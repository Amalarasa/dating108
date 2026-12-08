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

  /** Сохраняет анкету (только то, что нужно для подбора) и возвращает число совпадений или null. */
  async function saveAndCount(state, lang) {
    if (!enabled()) return null;
    try {
      return await withTimeout((async () => {
        const sb = await client();
        let { data: { session } } = await sb.auth.getSession();
        if (!session) {
          const captcha = await captchaToken();
          const { data, error } = await sb.auth.signInAnonymously(captcha ? { options: { captchaToken: captcha } } : undefined);
          if (error) throw error;
          session = data.session;
        }
        const profile = {
          id: session.user.id,
          gender: state.gender,
          birth_year: Number(state.birth.y),
          intent: state.intent,
          intent2: state.intent2 || null,
          care_role: (state.intent === 'care' || state.intent2 === 'care') ? state.careRole : null,
          lang,
          consent_at: state.consentAt,
          completed: true
        };
        const up = await sb.from('profiles').upsert(profile);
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

  return { enabled, saveAndCount };
})();
