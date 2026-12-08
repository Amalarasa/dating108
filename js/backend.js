/**
 * Dating 108 — связь с сервером (Supabase).
 * Если в config.js не указан supabaseUrl или сервер недоступен, сайт работает как раньше,
 * просто без счётчика совпадений.
 */
window.D108_BACKEND = (function () {
  const cfg = window.D108_CONFIG;
  let clientPromise = null;

  const enabled = () => !!(cfg.supabaseUrl && cfg.supabaseKey);

  function loadLib() {
    if (window.supabase && window.supabase.createClient) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'js/vendor/supabase-2.119.2.js';
      s.onload = resolve; s.onerror = () => reject(new Error('lib'));
      document.head.appendChild(s);
    });
  }

  function client() {
    if (!clientPromise) {
      clientPromise = loadLib().then(() => window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
        auth: { persistSession: true, autoRefreshToken: true, storageKey: 'd108_auth' }
      }));
      clientPromise.catch(() => { clientPromise = null; });
    }
    return clientPromise;
  }

  // CAPTCHA (Cloudflare Turnstile): невидима для большинства людей,
  // окошко проверки появляется внизу экрана, только если Cloudflare сомневается.
  function loadTurnstile() {
    if (window.turnstile) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.onload = resolve; s.onerror = () => reject(new Error('captcha'));
      document.head.appendChild(s);
    });
  }
  function captchaToken() {
    if (!cfg.turnstileSiteKey) return Promise.resolve(undefined);
    return loadTurnstile().then(() => new Promise((resolve, reject) => {
      let box = document.getElementById('d108-captcha');
      if (!box) { box = document.createElement('div'); box.id = 'd108-captcha'; document.body.appendChild(box); }
      box.innerHTML = '';
      const id = window.turnstile.render(box, {
        sitekey: cfg.turnstileSiteKey,
        appearance: 'interaction-only',
        language: 'auto',
        callback: token => { resolve(token); setTimeout(() => { try { window.turnstile.remove(id); } catch (e) { /* ignore */ } }, 0); },
        'error-callback': () => reject(new Error('captcha')),
        'expired-callback': () => reject(new Error('captcha expired'))
      });
    }));
  }

  function withTimeout(p, ms) {
    return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
  }

  /** Текущий сеанс; если его нет — анонимный вход (с CAPTCHA). */
  async function ensureSession(sb) {
    let { data: { session } } = await sb.auth.getSession();
    if (!session) {
      const captcha = await captchaToken();
      const { data, error } = await sb.auth.signInAnonymously(captcha ? { options: { captchaToken: captcha } } : undefined);
      if (error) throw error;
      session = data.session;
    }
    return session;
  }

  /** Строка таблицы profiles: только то, что нужно для подбора. */
  const pad2 = v => String(v).padStart(2, '0');
  function profileRow(id, state, lang) {
    const b = state.birth || {};
    return {
      id,
      name: state.name || null,
      birth_date: (b.y && b.m && b.d) ? `${b.y}-${pad2(b.m)}-${pad2(b.d)}` : null,
      gender: state.gender,
      birth_year: Number(state.birth.y),
      intent: state.intent,
      intent2: state.intent2 || null,
      care_role: (state.intent === 'care' || state.intent2 === 'care') ? state.careRole : null,
      lang,
      consent_at: state.consentAt,
      completed: true
    };
  }

  /** Сохраняет анкету (только то, что нужно для подбора) и возвращает число совпадений или null. */
  async function saveAndCount(state, lang) {
    if (!enabled()) return null;
    try {
      return await withTimeout((async () => {
        const sb = await client();
        const session = await ensureSession(sb);
        const up = await sb.from('profiles').upsert(profileRow(session.user.id, state, lang));
        if (up.error) throw up.error;
        const { data, error } = await sb.rpc('count_matches');
        if (error) throw error;
        return typeof data === 'number' ? data : null;
      })(), 30000); // с запасом: проверка CAPTCHA может потребовать действия человека
    } catch (e) {
      console.warn('Dating 108: сервер недоступен —', e && e.message);
      return null;
    }
  }

  // ---------- Подтверждение телефона по SMS (Twilio Verify через Supabase) ----------
  const digits = p => String(p || '').replace(/\D/g, '');

  /** Код ошибки для экрана: 'limit' | 'code' | 'send' | 'network' */
  function phoneError(e) {
    const code = String((e && (e.code || e.error_code)) || '');
    const msg = String((e && e.message) || '');
    const status = e && e.status;
    if (/sms_send_failed|provider/i.test(code + ' ' + msg)) return 'send';
    if (status === 429 || /rate_limit|over_.*limit|too many|frequency|only request this after/i.test(code + ' ' + msg)) return 'limit';
    if (/otp_expired|otp_disabled|invalid.*(otp|token|code)|token.*(expired|invalid)/i.test(code + ' ' + msg)) return 'code';
    if (/fetch|network|timeout/i.test(msg)) return 'network';
    console.warn('Dating 108: телефон —', code, msg);
    return 'send';
  }

  /**
   * Отправляет SMS с кодом. Возвращает режим:
   *  'link'  — номер новый: он будет привязан к текущей анкете;
   *  'login' — номер уже есть в базе: код откроет существующую анкету (вторая не создаётся);
   *  'done'  — этот номер уже подтверждён в текущем сеансе.
   */
  async function sendPhoneCode(phone) {
    const sb = await client();
    const session = await ensureSession(sb);
    const u = session.user;
    if (u.phone && digits(u.phone) === digits(phone) && u.phone_confirmed_at) return 'done';
    const r = await sb.auth.updateUser({ phone });
    if (!r.error) return 'link';
    const taken = r.error.code === 'phone_exists' || /already (been )?registered|already exists/i.test(r.error.message || '');
    if (!taken) throw r.error;
    const captcha = await captchaToken();
    const r2 = await sb.auth.signInWithOtp({ phone, options: { shouldCreateUser: false, captchaToken: captcha } });
    if (r2.error) throw r2.error;
    return 'login';
  }

  /** Проверяет код и сохраняет ответы в подтверждённую анкету. */
  async function verifyPhoneCode(phone, code, mode, state, lang) {
    const sb = await client();
    if (mode === 'login') {
      // анонимная копия анкеты на этом устройстве больше не нужна — ответы перейдут в анкету с этим номером
      const { data } = await sb.auth.getUser();
      if (data && data.user) await sb.from('profiles').delete().eq('id', data.user.id);
    }
    const r = await sb.auth.verifyOtp({ phone, token: code, type: mode === 'login' ? 'sms' : 'phone_change' });
    if (r.error) throw r.error;
    const user = (r.data && r.data.user) || (await sb.auth.getUser()).data.user;
    if (state && state.gender && state.intent) { // вход «только по номеру» без ответов — ничего не перезаписываем
      const up = await sb.from('profiles').upsert(profileRow(user.id, state, lang));
      if (up.error) throw up.error;
    }
    return user.id;
  }

  /** Запоминает на сервере шаг, на котором участник остановился (только для анкет с подтверждённым номером). */
  async function saveProgress(step) {
    const sb = await client();
    const { data: { session } } = await sb.auth.getSession();
    if (!session || !session.user.phone) return;
    await sb.from('profiles').update({ progress_step: step }).eq('id', session.user.id);
  }

  /** Анкета текущего пользователя с сервера (для продолжения на другом устройстве) или null. */
  async function loadProfile() {
    const sb = await client();
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return null;
    const { data, error } = await sb.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
    if (error) throw error;
    return data || null;
  }

  return { enabled, saveAndCount, sendPhoneCode, verifyPhoneCode, loadProfile, saveProgress, phoneError };
})();
