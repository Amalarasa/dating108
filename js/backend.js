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
          const { data, error } = await sb.auth.signInAnonymously();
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
      })(), 10000);
    } catch (e) {
      console.warn('Dating 108: сервер недоступен —', e && e.message);
      return null;
    }
  }

  return { enabled, saveAndCount };
})();
