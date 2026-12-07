/**
 * Dating 108 — языковой модуль
 *
 * Каждый язык — отдельный файл lang/<код>.js, который вызывает
 *   D108_I18N.register({ code, name, short, strings, ageText })
 * Список подключаемых языков задаётся в js/config.js.
 * Если строки нет в текущем языке, берётся запасной язык, затем русский, затем сам ключ.
 */
window.D108_I18N = (function () {
  const cfg = window.D108_CONFIG;
  const packs = {};
  let current = cfg.defaultLanguage;

  function register(pack) {
    if (!pack || !pack.code || !pack.strings) return;
    packs[pack.code] = pack;
  }

  function lookup(key) {
    const order = [current, cfg.fallbackLanguage, 'ru'];
    for (const code of order) {
      const p = packs[code];
      if (p && Object.prototype.hasOwnProperty.call(p.strings, key)) return p.strings[key];
    }
    return key;
  }

  // Пол пользователя для окончаний: 'm' | 'f' | '' (не указан)
  let gender = '';
  function setGender(g) { gender = (g === 'm' || g === 'f') ? g : ''; }

  /**
   * Окончания по полу: в строке пишется [[мужская форма|женская форма]],
   * например 'Я [[готов|готова]] отвечать'. Если пол ещё не указан —
   * выводится «готов(а)» (или «согласен/согласна», если формы не продолжают друг друга).
   */
  function genderize(s) {
    return s.replace(/\[\[([^|\]]*)\|([^\]]*)\]\]/g, (_, m, f) => {
      if (gender === 'm') return m;
      if (gender === 'f') return f;
      return f.startsWith(m) ? m + '(' + f.slice(m.length) + ')' : m + '/' + f;
    });
  }

  /** t('key', {name: 'Анна'}) — строка текущего языка с подстановкой {name} */
  function t(key, vars) {
    let s = genderize(lookup(key));
    if (vars) {
      Object.keys(vars).forEach(k => { s = s.split('{' + k + '}').join(String(vars[k])); });
    }
    return s;
  }

  /** То же, но переносы строк превращаются в <br> — для вывода в HTML */
  function th(key, vars) {
    return t(key, vars).replace(/\n/g, '<br>');
  }

  function has(key) {
    return lookup(key) !== key;
  }

  function ageText(n) {
    const p = packs[current] || packs[cfg.fallbackLanguage];
    return p && p.ageText ? p.ageText(n) : String(n);
  }

  /** «Навстречу вам идут 12 женщин» — с правильным склонением; seek = 'm' | 'f' (кого ищут) */
  function matchText(n, seek) {
    const p = packs[current] || packs[cfg.fallbackLanguage];
    return p && p.matchText ? p.matchText(n, seek) : String(n);
  }

  function available() {
    return cfg.languages.filter(c => packs[c]).map(c => packs[c]);
  }

  function set(code) {
    if (!packs[code]) return false;
    current = code;
    document.documentElement.lang = code;
    try { localStorage.setItem(cfg.langStorageKey, code); } catch (e) { /* хранилище недоступно */ }
    return true;
  }

  function detect() {
    let saved = null;
    try { saved = localStorage.getItem(cfg.langStorageKey); } catch (e) { /* ignore */ }
    if (saved && packs[saved]) return saved;
    const nav = (navigator.languages || [navigator.language || '']).map(l => String(l).toLowerCase());
    for (const l of nav) {
      const base = l.split('-')[0];
      const alias = (base === 'no' || base === 'nn') ? 'nb' : base;
      if (packs[alias]) return alias;
    }
    return packs[cfg.defaultLanguage] ? cfg.defaultLanguage : Object.keys(packs)[0];
  }

  /** Подгружает файлы языков из config.languages, затем вызывает done() */
  function load(done) {
    let left = cfg.languages.length;
    if (!left) { done(); return; }
    cfg.languages.forEach(code => {
      const s = document.createElement('script');
      s.src = 'lang/' + code + '.js';
      s.onload = s.onerror = () => { if (--left === 0) done(); };
      document.head.appendChild(s);
    });
  }

  return { register, t, th, has, ageText, matchText, available, set, setGender, detect, load, get current() { return current; } };
})();
