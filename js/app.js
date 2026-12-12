/**
 * Dating 108 — анкета (первый этап: правила, имя, дата рождения, направление)
 * Прогресс сохраняется в браузере после каждого действия.
 */
(function () {
  const cfg = window.D108_CONFIG;
  const I = window.D108_I18N;
  const t = I.t, th = I.th;

  const RULES_COUNT = 5;
  // Варианты направления знакомства; тексты — intent.opt.<id>.title / .desc в языковых файлах
  const INTENTS = ['free', 'allies', 'parity', 'care', 'family'];
  const STEPS =['rules', 'consent', 'name', 'birth', 'intent']; // шаги с прогрессом; 'done' — итог

  // ---------- Состояние ----------
  const blank = () => ({ step: 'rules', rule: 0, rulesChecked: [],
    consentData: false, consentAge: false, consentAt: '',
    name: '', nameAccepted: false, gender: '', birth: { d: '', m: '', y: '' }, intent: '', intent2: '', careRole: '',
    phone: '', phoneCountry: 'NO', phoneLocal: '', phoneMode: '', phoneSentAt: 0, phoneVerifiedAt: '' });
  let state = load();
  // Вход «только по номеру» (продолжить анкету с другого устройства)
  let phoneLoginOnly = false, phoneReturn = 'rules', loginNotice = '';

  function load() {
    try {
      const raw = localStorage.getItem(cfg.storageKey);
      if (raw) return Object.assign(blank(), JSON.parse(raw));
    } catch (e) { /* нет хранилища или повреждённые данные */ }
    return blank();
  }
  function save() {
    try { localStorage.setItem(cfg.storageKey, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }
  function go(step) {
    state.step = step; save(); render(); window.scrollTo(0, 0);
    // с подтверждённым номером шаг запоминается и на сервере — чтобы продолжить с другого устройства
    if (state.phoneVerifiedAt && step !== 'phone' && window.D108_BACKEND && D108_BACKEND.enabled()) D108_BACKEND.saveProgress(state.step).catch(() => {});
  }

  // ---------- Помощники ----------
  const $ = sel => document.querySelector(sel);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const quote = (qKey, aKey) => I.has(qKey) && t(qKey)
    ? `<blockquote class="quote">${th(qKey)}<cite>${th(aKey)}</cite></blockquote>` : '';
  // Абзац текста. Строка, начинающаяся с «!! », — важное: выводится выделенным блоком.
  const para = key => {
    if (!I.has(key) || !t(key)) return '';
    const s = th(key);
    return s.startsWith('!! ') ? `<p class="important">${s.slice(3)}</p>` : `<p>${s}</p>`;
  };
  const check = (id, key, on) => `
    <label class="check ${on ? 'checked' : ''}" for="${id}">
      <input type="checkbox" id="${id}" ${on ? 'checked' : ''}>
      <span class="box" aria-hidden="true"></span>
      <span>${th(key)}</span>
    </label>`;

  // ---------- Меню (клик по логотипу) ----------
  // Логотип открывает и закрывает плашку слева. Пункты: «Обновить», «Поделиться» (список мессенджеров).
  const ICON = {
    refresh: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5"/></svg>',
    share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" aria-hidden="true" class="chev"><path d="M9 6l6 6-6 6"/></svg>',
    phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>',
    settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true" class="tick"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
  };
  let menuOpen = false, shareOpen = false, settingsOpen = false;
  const shareUrl = () => location.origin + '/';
  function shareTargets() {
    const url = shareUrl(), text = t('share.text'), both = text + ' ' + url;
    const e = encodeURIComponent;
    const mobile = window.matchMedia('(pointer: coarse)').matches;
    const list = [];
    if (navigator.share) list.push({ id: 'native', label: t('share.native') });
    list.push({ id: 'whatsapp', label: 'WhatsApp', href: 'https://wa.me/?text=' + e(both) });
    list.push({ id: 'telegram', label: 'Telegram', href: 'https://t.me/share/url?url=' + e(url) + '&text=' + e(text) });
    if (mobile) list.push({ id: 'viber', label: 'Viber', href: 'viber://forward?text=' + e(both) });
    if (mobile) list.push({ id: 'messenger', label: 'Messenger', href: 'fb-messenger://share/?link=' + e(url) });
    if (mobile) list.push({ id: 'sms', label: t('share.sms'), href: 'sms:?&body=' + e(both) });
    list.push({ id: 'email', label: t('share.email'), href: 'mailto:?subject=' + e(t('share.title')) + '&body=' + e(both) });
    list.push({ id: 'copy', label: t('share.copy') });
    return list;
  }
  function renderMenu() {
    const m = $('#menu'); if (!m) return;
    m.setAttribute('aria-label', t('menu.label'));
    m.innerHTML = `
      <button class="menu-item" data-act="refresh">${ICON.refresh}<span>${esc(t('menu.refresh'))}</span></button>
      ${!state.phoneVerifiedAt && D108_BACKEND.enabled() ? `<button class="menu-item" data-act="login">${ICON.phone}<span>${esc(t('menu.login'))}</span></button>` : ''}
      <button class="menu-item ${shareOpen ? 'open' : ''}" data-act="share" aria-expanded="${shareOpen}">${ICON.share}<span>${esc(t('menu.share'))}</span>${ICON.chevron}</button>
      <div class="share-list" ${shareOpen ? '' : 'hidden'}>
        ${shareTargets().map(x => x.href
          ? `<a class="share-item" data-share="${x.id}" href="${esc(x.href)}" target="_blank" rel="noopener">${esc(x.label)}</a>`
          : `<button class="share-item" data-share="${x.id}">${esc(x.label)}</button>`).join('')}
        <p class="share-note" id="share-note" aria-live="polite"></p>
      </div>
      <button class="menu-item ${settingsOpen ? 'open' : ''}" data-act="settings" aria-expanded="${settingsOpen}">${ICON.settings}<span>${esc(t('menu.settings'))}</span>${ICON.chevron}</button>
      <div class="share-list settings-list" ${settingsOpen ? '' : 'hidden'}>
        <p class="sub-title">${esc(t('lang.label'))}</p>
        ${I.available().map(p => `<button class="share-item lang-item ${p.code === I.current ? 'active' : ''}" data-lang="${p.code}" aria-pressed="${p.code === I.current}"><span>${esc(p.name)}</span>${p.code === I.current ? ICON.check : ''}</button>`).join('')}
      </div>`;
    m.querySelector('[data-act="settings"]').onclick = () => { settingsOpen = !settingsOpen; renderMenu(); };
    m.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { I.set(b.dataset.lang); render(); });
    m.querySelector('[data-act="refresh"]').onclick = () => location.reload();
    const loginBtn = m.querySelector('[data-act="login"]');
    if (loginBtn) loginBtn.onclick = () => {
      phoneLoginOnly = true; phoneReturn = state.step === 'phone' ? 'rules' : state.step;
      state.phoneSentAt = 0; state.phoneMode = ''; phoneErr = '';
      setMenu(false); go('phone');
    };
    m.querySelector('[data-act="share"]').onclick = () => { shareOpen = !shareOpen; renderMenu(); };
    const nat = m.querySelector('[data-share="native"]');
    if (nat) nat.onclick = () => navigator.share({ title: t('share.title'), text: t('share.text'), url: shareUrl() }).catch(() => {});
    m.querySelector('[data-share="copy"]').onclick = async () => {
      const note = $('#share-note');
      try { await navigator.clipboard.writeText(shareUrl()); }
      catch (e) { // запасной способ для старых браузеров
        const ta = document.createElement('textarea'); ta.value = shareUrl(); document.body.appendChild(ta);
        ta.select(); try { document.execCommand('copy'); } catch (e2) { /* ignore */ } ta.remove();
      }
      note.textContent = t('share.copied');
    };
  }
  function setMenu(open) {
    menuOpen = open;
    if (!open) { shareOpen = false; settingsOpen = false; }
    const top = Math.max(0, document.querySelector('.sticky-top').getBoundingClientRect().bottom);
    document.documentElement.style.setProperty('--menu-top', top + 'px');
    renderMenu();
    $('#menu').classList.toggle('open', open);
    $('#menu').setAttribute('aria-hidden', String(!open));
    $('#menu-overlay').hidden = !open;
    $('#menu-toggle').setAttribute('aria-expanded', String(open));
  }
  const toggle = $('#menu-toggle');
  if (toggle) {
    toggle.setAttribute('role', 'button'); toggle.tabIndex = 0; toggle.setAttribute('aria-controls', 'menu');
    toggle.onclick = () => setMenu(!menuOpen);
    toggle.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setMenu(!menuOpen); } };
    $('#menu-overlay').onclick = () => setMenu(false);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && menuOpen) setMenu(false); });
  }

  // Тонкая линия под закреплённой шапкой, когда страница прокручена
  const stickyTop = document.querySelector('.sticky-top');
  const onScroll = () => stickyTop.classList.toggle('scrolled', window.scrollY > 4);
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // ---------- Шапка, прогресс, подвал ----------
  function renderChrome() {
    document.title = t('app.title');
    $('#footer').textContent = t('footer');

    const sw = $('#lang-switch');
    sw.setAttribute('aria-label', t('lang.label'));
    // В шапке — только текущий язык; выбор языка — в меню «Настройки»
    const cur = I.available().find(p => p.code === I.current);
    sw.innerHTML = cur ? `<button class="lang-btn active" title="${esc(cur.name)}">${esc(cur.short || cur.code.toUpperCase())}</button>` : '';
    const lb = sw.querySelector('.lang-btn');
    if (lb) lb.onclick = () => { settingsOpen = true; setMenu(true); };
    if (menuOpen) renderMenu(); // подписи меню — на выбранном языке

    const idx = STEPS.indexOf(state.step);
    const prog = $('#progress');
    if (idx === -1) { prog.hidden = true; return; }
    prog.hidden = false;
    let fraction = idx / STEPS.length;
    if (state.step === 'rules') fraction = (state.rule / RULES_COUNT) / STEPS.length;
    $('#progress-fill').style.width = Math.max(4, Math.round(fraction * 100)) + '%';
    $('#progress-label').textContent = t('progress.step', { n: idx + 1, total: STEPS.length, label: t('step.' + state.step) });
  }

  // ---------- Экран 1: правила (по одному на экран) ----------
  function renderRules(app) {
    const i = state.rule, n = i + 1;
    const on = !!state.rulesChecked[i];
    app.innerHTML = `
      <h1 class="screen-title">${th('rules.title')}</h1>
      <p class="counter">${t('rules.counter', { n, total: RULES_COUNT })}</p>
      <article class="card">
        <h2>${th('card.' + n + '.title')}</h2>
        ${para('card.' + n + '.p1')}${para('card.' + n + '.p2')}${para('card.' + n + '.p3')}${para('card.' + n + '.p4')}
        ${quote('card.' + n + '.quote', 'card.' + n + '.author')}
      </article>
      ${check('rule-check', 'card.' + n + '.check', on)}
      <div class="actions">
        <button class="btn btn-primary" id="next" ${on ? '' : 'disabled'}>${t('nav.next')}</button>
        <p class="hint">${on ? '' : t('rules.hint')}</p>
        ${i > 0 ? `<button class="btn btn-ghost" id="back">${t('nav.back')}</button>` : ''}
      </div>`;

    $('#rule-check').onchange = e => { state.rulesChecked[i] = e.target.checked; save(); renderRules(app); renderChrome(); };
    $('#next').onclick = () => {
      if (i < RULES_COUNT - 1) { state.rule = i + 1; save(); render(); window.scrollTo(0, 0); }
      else go('consent');
    };
    const back = $('#back'); if (back) back.onclick = () => { state.rule = i - 1; save(); render(); };
  }

  // ---------- Экран 2: согласие на обработку данных ----------
  let policyOpen = false;
  function renderConsent(app) {
    const ok = state.consentData && state.consentAge;
    const items = [1, 2, 3, 4].map(i => `<li>${th('consent.what.' + i)}</li>`).join('');
    const section = (k) => `<h3>${th('consent.' + k + '.title')}</h3><p>${th('consent.' + k)}</p>`;
    app.innerHTML = `
      <h1 class="screen-title">${th('consent.title')}</h1>
      <article class="card consent">
        <p class="lead">${th('consent.lead')}</p>
        <h3>${th('consent.what.title')}</h3>
        <ul class="bullets">${items}</ul>
        <p class="note">${th('consent.what.note')}</p>
        ${section('why')}${section('where')}${section('rights')}
        <button class="link-btn" id="policy-toggle" aria-expanded="${policyOpen}">${t('consent.policy.link')}</button>
        <p class="note" id="policy-stub" ${policyOpen ? '' : 'hidden'}>${th('consent.policy.stub')}</p>
      </article>
      ${check('consent-data', 'consent.check.data', state.consentData)}
      ${check('consent-age', 'consent.check.age', state.consentAge)}
      <div class="actions">
        <button class="btn btn-primary" id="next" ${ok ? '' : 'disabled'}>${t('nav.next')}</button>
        <p class="hint">${ok ? '' : t('consent.btn.hint')}</p>
        <button class="btn btn-ghost" id="back">${t('nav.back')}</button>
      </div>`;

    const keep = () => { const y = window.scrollY; renderConsent(app); window.scrollTo(0, y); };
    $('#consent-data').onchange = e => { state.consentData = e.target.checked; save(); keep(); };
    $('#consent-age').onchange = e => { state.consentAge = e.target.checked; save(); keep(); };
    $('#policy-toggle').onclick = () => { policyOpen = !policyOpen; keep(); };
    $('#next').onclick = () => {
      if (!(state.consentData && state.consentAge)) return;
      state.consentAt = new Date().toISOString(); // когда дано согласие — понадобится для учёта согласий на сервере
      go('name');
    };
    $('#back').onclick = () => { state.rule = RULES_COUNT - 1; go('rules'); };
  }

  // ---------- Экран 3: имя ----------
  function normalizeName(v) { return v.replace(/\s+/g, ' ').trim(); }
  function nameError(v) {
    const s = normalizeName(v);
    if (!s) return 'name.err.empty';
    if (!/^[\p{L} ]+$/u.test(s)) return 'name.err.chars';
    const words = s.split(' ');
    if (words.length > 2) return 'name.err.words';
    if (s.replace(/ /g, '').length < 2) return 'name.err.short';
    if (s.length > 40) return 'name.err.long';
    const capOk = w => w[0] === w[0].toLocaleUpperCase() && w[0] !== w[0].toLocaleLowerCase();
    if (!words.every(capOk)) return 'name.err.capital';
    return '';
  }

  let nameExpanded = false;
  function renderName(app) {
    app.innerHTML = `
      <h1 class="screen-title">${th('name.title')}</h1>
      <article class="card">
        <h2>${th('name.block.title')}</h2>
        ${para('name.p1')}${para('name.p2')}
        <div id="name-more" ${nameExpanded ? '' : 'hidden'}>
          ${para('name.p3')}${para('name.p4')}${para('name.p5')}${para('name.p6')}
        </div>
        <button class="link-btn" id="name-toggle">${t(nameExpanded ? 'name.collapse' : 'name.expand')}</button>
        ${quote('name.quote', 'name.author')}
      </article>
      ${check('name-check', 'name.check', state.nameAccepted)}
      <div class="card">
        <label class="field-label" for="name-input">${t('name.field')}</label>
        <input class="input" id="name-input" type="text" autocomplete="given-name" autocapitalize="words" maxlength="60" value="${esc(state.name)}">
        <p class="error" id="name-error" role="alert"></p>
        <p class="field-hint">${th('name.field.hint')}</p>
      </div>
      <div class="actions">
        <button class="btn btn-primary" id="next">${t('nav.next')}</button>
        <p class="hint" id="name-hint"></p>
        <button class="btn btn-ghost" id="back">${t('nav.back')}</button>
      </div>`;

    const input = $('#name-input');
    let touched = !!state.name;
    const update = () => {
      const err = nameError(input.value);
      const ok = !err && state.nameAccepted;
      $('#next').disabled = !ok;
      $('#name-error').textContent = (touched && err) ? t(err) : '';
      input.classList.toggle('invalid', touched && !!err);
      $('#name-hint').textContent = (ok || (touched && err && state.nameAccepted)) ? '' : t('name.btn.hint');
    };
    input.oninput = () => { state.name = input.value; save(); update(); };
    input.onblur = () => { touched = true; update(); };
    $('#name-check').onchange = e => {
      state.nameAccepted = e.target.checked; save();
      e.target.closest('.check').classList.toggle('checked', e.target.checked); update();
    };
    $('#name-toggle').onclick = () => { nameExpanded = !nameExpanded; renderName(app); };
    $('#next').onclick = () => {
      touched = true;
      if (nameError(input.value) || !state.nameAccepted) { update(); return; }
      state.name = normalizeName(input.value); go('birth');
    };
    $('#back').onclick = () => go('consent');
    update();
  }

  // ---------- Экран 3: дата рождения ----------
  function ageOn(d, m, y, now) {
    let age = now.getFullYear() - y;
    if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--;
    return age;
  }
  function zodiac(d, m) {
    // для каждого месяца: [день начала нового знака, новый знак, знак до этого дня]
    const starts = { 1: [20, 'aquarius', 'capricorn'], 2: [19, 'pisces', 'aquarius'], 3: [21, 'aries', 'pisces'],
      4: [20, 'taurus', 'aries'], 5: [21, 'gemini', 'taurus'], 6: [21, 'cancer', 'gemini'], 7: [23, 'leo', 'cancer'],
      8: [23, 'virgo', 'leo'], 9: [23, 'libra', 'virgo'], 10: [23, 'scorpio', 'libra'], 11: [22, 'sagittarius', 'scorpio'],
      12: [22, 'capricorn', 'sagittarius'] };
    const s = starts[m];
    return d >= s[0] ? s[1] : s[2];
  }
  function birthCheck(b) {
    if (!b.d || !b.m || !b.y) return { err: '', ready: false };
    const d = +b.d, m = +b.m, y = +b.y;
    const dt = new Date(y, m - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return { err: 'birth.err.invalid', ready: true };
    const age = ageOn(d, m, y, new Date());
    if (age < cfg.minAge) return { err: 'birth.err.young', ready: true };
    if (age > cfg.maxAge) return { err: 'birth.err.old', ready: true };
    return { err: '', ready: true, age, sign: zodiac(d, m) };
  }

  function birthOk() { const r = birthCheck(state.birth); return r.ready && !r.err && !!state.gender; }

  function renderBirth(app) {
    const nowY = new Date().getFullYear();
    const b = state.birth;
    const opt = (val, label, sel) => `<option value="${val}" ${String(sel) === String(val) ? 'selected' : ''}>${label}</option>`;
    let days = opt('', '—', b.d); for (let i = 1; i <= 31; i++) days += opt(i, i, b.d);
    let months = opt('', '—', b.m); for (let i = 1; i <= 12; i++) months += opt(i, t('birth.m' + i), b.m);
    let years = opt('', '—', b.y); for (let y = nowY - cfg.minAge; y >= nowY - cfg.maxAge; y--) years += opt(y, y, b.y);
    const named = !!state.name;

    app.innerHTML = `
      <h1 class="screen-title">${th('birth.title')}</h1>
      <article class="card">
        <h2>${named ? t('birth.block.title.named', { name: esc(state.name) }) : th('birth.block.title')}</h2>
        ${para('birth.p1')}${para('birth.p2')}
        ${quote('birth.quote', 'birth.author')}
      </article>
      <div class="card">
        <p class="field-label" id="gender-label">${t('birth.gender.label')}</p>
        <div class="seg" role="radiogroup" aria-labelledby="gender-label">
          ${['m', 'f'].map(g => `<button class="seg-btn ${state.gender === g ? 'selected' : ''}" data-gender="${g}" role="radio" aria-checked="${state.gender === g}">${t('birth.gender.' + g)}</button>`).join('')}
        </div>
        <div class="date-row">
          <div><label for="bd">${t('birth.day')}</label><select class="select" id="bd">${days}</select></div>
          <div><label for="bm">${t('birth.month')}</label><select class="select" id="bm">${months}</select></div>
          <div><label for="by">${t('birth.year')}</label><select class="select" id="by">${years}</select></div>
        </div>
        <p class="error" id="birth-error" role="alert"></p>
        <div id="age-result"></div>
        <p class="privacy">${named ? t('birth.privacy.named', { name: esc(state.name) }) : t('birth.privacy.anon')}</p>
      </div>
      <div class="actions">
        <button class="btn btn-primary" id="next" disabled>${t('nav.next')}</button>
        <p class="hint" id="birth-hint"></p>
        <button class="btn btn-ghost" id="back">${t('nav.back')}</button>
      </div>`;

    const update = () => {
      const r = birthCheck(state.birth);
      $('#birth-error').textContent = r.err ? t(r.err) : '';
      ['#bd', '#bm', '#by'].forEach(s => $(s).classList.toggle('invalid', !!r.err));
      $('#age-result').innerHTML = (r.ready && !r.err)
        ? `<div class="age-result"><span>${t('birth.age.prefix')} ${esc(I.ageText(r.age))}</span><span>·</span><span>${t('birth.zodiac.' + r.sign)}</span></div>` : '';
      const ok = r.ready && !r.err && !!state.gender;
      $('#next').disabled = !ok;
      $('#birth-hint').textContent = (ok || r.err) ? '' : t('birth.btn.hint');
    };
    const bind = (sel, k) => { $(sel).onchange = e => { state.birth[k] = e.target.value; save(); update(); }; };
    bind('#bd', 'd'); bind('#bm', 'm'); bind('#by', 'y');
    app.querySelectorAll('[data-gender]').forEach(b => b.onclick = () => {
      state.gender = b.dataset.gender; save(); I.setGender(state.gender);
      app.querySelectorAll('[data-gender]').forEach(x => {
        const on = x.dataset.gender === state.gender;
        x.classList.toggle('selected', on); x.setAttribute('aria-checked', on);
      });
      update();
    });
    $('#next').onclick = () => { if (birthOk()) go('intent'); };
    $('#back').onclick = () => go('name');
    update();
  }

  // ---------- Экран 5: направление ----------
  // Максимум 2 направления: основное (state.intent) + дополнительное (state.intent2).
  // «Союз покровительства и заботы» требует выбора роли (state.careRole: 'give' | 'receive').
  const needsRole = () => state.intent === 'care' || state.intent2 === 'care';
  const intentOk = () => !!state.intent && (!needsRole() || !!state.careRole);

  function pickIntent(id) {
    if (state.intent === id) {            // снять основное — дополнительное становится основным
      state.intent = state.intent2 || ''; state.intent2 = '';
    } else if (state.intent2 === id) {    // снять дополнительное
      state.intent2 = '';
    } else if (!state.intent) {
      state.intent = id;
    } else {                              // второе нажатие — дополнительное (заменяет прежнее)
      state.intent2 = id;
    }
    if (!needsRole()) state.careRole = '';
  }

  function renderIntent(app) {
    const roleBox = () => `
      <div class="card role-box">
        <h3>${th('intent.care.title')}</h3>
        ${['give', 'receive'].map(r => `
          <button class="role-opt ${state.careRole === r ? 'selected' : ''}" data-role="${r}" aria-pressed="${state.careRole === r}">
            <span class="radio" aria-hidden="true"></span>${th('intent.care.' + r)}
          </button>`).join('')}
      </div>`;
    const card = id => {
      const main = state.intent === id, extra = state.intent2 === id;
      const cls = main ? 'selected' : (extra ? 'extra' : '');
      const badge = main ? `<span class="badge badge-main">${t('intent.badge.main')}</span>`
                  : extra ? `<span class="badge badge-extra">${t('intent.badge.extra')}</span>` : '';
      return `
      <button class="option ${cls}" data-intent="${id}" aria-pressed="${main || extra}">
        ${badge}
        <h3><span class="radio" aria-hidden="true"></span>${th('intent.opt.' + id + '.title')}</h3>
        <p>${th('intent.opt.' + id + '.desc')}</p>
      </button>
      ${extra ? `<button class="link-btn make-main" data-main="${id}">${t('intent.makeMain')}</button>` : ''}
      ${(id === 'care' && (main || extra)) ? roleBox() : ''}`;
    };
    const ok = intentOk();
    const hint = !state.intent ? t('intent.btn.hint') : (!ok ? t('intent.care.hint') : '');
    const keep = () => { const y = window.scrollY; renderIntent(app); window.scrollTo(0, y); };
    app.innerHTML = `
      <h1 class="screen-title">${th('intent.title')}</h1>
      <article class="card">
        <h2>${th('intent.block.title')}</h2>
        ${para('intent.p1')}${para('intent.howto')}
      </article>
      ${INTENTS.map(card).join('')}
      <div class="actions">
        <button class="btn btn-primary" id="next" ${ok ? '' : 'disabled'}>${t('nav.next')}</button>
        <p class="hint">${hint}</p>
        <button class="btn btn-ghost" id="back">${t('nav.back')}</button>
      </div>`;
    app.querySelectorAll('[data-intent]').forEach(b => b.onclick = () => { pickIntent(b.dataset.intent); save(); keep(); });
    app.querySelectorAll('[data-main]').forEach(b => b.onclick = () => {
      const was = state.intent; state.intent = b.dataset.main; state.intent2 = was; save(); keep();
    });
    app.querySelectorAll('[data-role]').forEach(b => b.onclick = () => { state.careRole = b.dataset.role; save(); keep(); });
    $('#next').onclick = () => { if (intentOk()) go('done'); };
    $('#back').onclick = () => go('birth');
  }

  // ---------- Итог ----------
  function renderDone(app) {
    const r = birthCheck(state.birth);
    const title = id => t('intent.opt.' + id + '.title');
    app.innerHTML = `
      <img src="assets/celebrate.svg" alt="" class="done-art" width="180" height="164">
      <h1 class="screen-title center">${th('done.title')}</h1>
      <p class="center">${th('done.thanks')}</p>
      <div id="match-result" class="match" ${D108_BACKEND.enabled() ? '' : 'hidden'}>
        <p class="match-loading">${th('done.loading')}</p>
      </div>
      <p class="center">${th('done.next')}</p>
      <div class="card">
        <ul class="summary">
          <li><span>${t('done.name')}</span><span>${esc(state.name)}</span></li>
          <li><span>${t('done.gender')}</span><span>${state.gender ? t('birth.gender.' + state.gender) : '—'}</span></li>
          <li><span>${t('done.age')}</span><span>${r.age != null ? esc(I.ageText(r.age)) + ' · ' + t('birth.zodiac.' + r.sign) : '—'}</span></li>
          <li><span>${t('done.intent')}</span><span>${title(state.intent)}</span></li>
          ${state.intent2 ? `<li><span>${t('done.intent2')}</span><span>${title(state.intent2)}</span></li>` : ''}
          ${state.careRole ? `<li><span>${t('done.role')}</span><span>${t('intent.care.' + state.careRole)}</span></li>` : ''}
        </ul>
      </div>
      <div class="actions">
        <button class="btn btn-primary" id="confirm">${t('done.confirm')}</button>
        <button class="btn btn-ghost" id="edit">${t('done.edit')}</button>
      </div>`;
    $('#confirm').onclick = () => {
      state.confirmedAt = new Date().toISOString();
      go(state.phoneVerifiedAt || !D108_BACKEND.enabled() ? 'next' : 'phone');
    };
    $('#edit').onclick = () => go('name');
    showMatches();
  }

  // ---------- После подтверждения: следующий этап (пока заглушка) ----------
  function renderNext(app) {
    app.innerHTML = `
      <img src="assets/celebrate.svg" alt="" class="done-art" width="180" height="164">
      <h1 class="screen-title center">${th('next.title')}</h1>
      ${state.phoneMode === 'login' ? `<div class="alert" role="alert"><p class="alert-title">${th('phone.existing.title')}</p><p>${th('phone.existing')}</p></div>` : ''}
      <p class="center">${th('next.text')}</p>
      <div class="actions">
        <button class="btn btn-ghost" id="back">${t('next.back')}</button>
      </div>`;
    $('#back').onclick = () => go('done');
  }

  // ---------- Подтверждение телефона по SMS ----------
  const RESEND_SECONDS = 60;
  let phoneTimer = null, phoneBusy = false, phoneErr = '';
  const normPhone = v => { const d = String(v || '').replace(/[^\d+]/g, ''); return d.startsWith('00') ? '+' + d.slice(2) : d; };
  // Код страны выбирается из списка, номер вводится без него (начальный 0 убираем, кроме Италии).
  // Если человек вставил номер целиком с «+», берём его как есть.
  const countryOf = iso => (window.D108_COUNTRIES || []).find(c => c.iso === iso) || { iso: 'NO', code: '47' };
  function fullPhone(iso, local) {
    const raw = String(local || '').trim();
    if (raw.startsWith('+') || raw.startsWith('00')) return normPhone(raw);
    let d = raw.replace(/\D/g, '');
    if (iso !== 'IT') d = d.replace(/^0+/, '');
    return '+' + countryOf(iso).code + d;
  }
  const phoneOk = (iso, local) => String(local || '').replace(/\D/g, '').length >= 4 && /^\+[1-9]\d{6,14}$/.test(fullPhone(iso, local));
  const flag = iso => iso.replace(/./g, c => String.fromCodePoint(127397 + c.charCodeAt(0)));
  function countryOptions(selected) {
    let dn = null;
    try { dn = new Intl.DisplayNames([I.current], { type: 'region' }); } catch (e) { /* старый браузер — покажем коды */ }
    const name = iso => { try { return (dn && dn.of(iso)) || iso; } catch (e) { return iso; } };
    const list = (window.D108_COUNTRIES || []).map(c => ({ iso: c.iso, code: c.code, name: name(c.iso) }))
      .sort((a, b) => a.name.localeCompare(b.name, I.current));
    const first = list.filter(c => c.iso === 'NO'); // Норвегия — первой в списке
    return first.concat(list.filter(c => c.iso !== 'NO')).map(c =>
      `<option value="${c.iso}" ${c.iso === selected ? 'selected' : ''}>${flag(c.iso)} ${esc(c.name)} +${c.code}</option>`).join('');
  }

  /** Заполняет ответы анкетой с сервера (вход по номеру на другом устройстве). */
  function applyProfile(row) {
    if (row.name) { state.name = row.name; state.nameAccepted = true; }
    state.gender = row.gender || state.gender;
    if (row.birth_date) {
      const [y, m, d] = String(row.birth_date).split('-');
      state.birth = { d: String(Number(d)), m: String(Number(m)), y: String(Number(y)) };
    }
    state.intent = row.intent || '';
    state.intent2 = row.intent2 || '';
    state.careRole = row.care_role || '';
    if (row.consent_at) { state.consentAt = row.consent_at; state.consentData = true; state.consentAge = true; }
    state.rulesChecked = Array(RULES_COUNT).fill(true); state.rule = RULES_COUNT - 1;
    state.confirmedAt = state.confirmedAt || new Date().toISOString();
    save();
  }

  function renderPhone(app) {
    clearInterval(phoneTimer);
    const sent = !!state.phoneSentAt && !!state.phoneMode;
    app.innerHTML = `
      <h1 class="screen-title">${th(phoneLoginOnly ? 'phone.login.title' : 'phone.title')}</h1>
      <article class="card">${phoneLoginOnly ? para('phone.login.p1') + para('phone.login.p2') : para('phone.p1') + para('phone.p2')}</article>
      ${sent ? `
      <div class="card">
        <p>${esc(t('phone.code.sent', { phone: state.phone }))}</p>
        <label class="field-label" for="code-input">${t('phone.code.field')}</label>
        <input class="input code-input" id="code-input" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]*">
        <p class="error" id="phone-error" role="alert">${phoneErr ? esc(t('phone.err.' + phoneErr)) : ''}</p>
      </div>
      <div class="actions">
        <button class="btn btn-primary" id="verify">${t('phone.code.check')}</button>
        <button class="btn btn-ghost" id="resend"></button>
        <button class="btn btn-ghost" id="change">${t('phone.code.change')}</button>
      </div>` : `
      <div class="card">
        <label class="field-label" for="phone-country">${t('phone.country')}</label>
        <select class="select" id="phone-country" autocomplete="tel-country-code">${countryOptions(state.phoneCountry || 'NO')}</select>
        <label class="field-label phone-label" for="phone-input">${t('phone.field')}</label>
        <div class="phone-row">
          <span class="phone-prefix" id="phone-prefix">+${countryOf(state.phoneCountry || 'NO').code}</span>
          <input class="input" id="phone-input" type="tel" inputmode="tel" autocomplete="tel-national" maxlength="20" value="${esc(state.phoneLocal || '')}">
        </div>
        <p class="error" id="phone-error" role="alert">${phoneErr ? esc(t('phone.err.' + phoneErr)) : ''}</p>
        <p class="field-hint">${th('phone.field.hint')}</p>
      </div>
      <div class="actions">
        <button class="btn btn-primary" id="send">${t('phone.send')}</button>
        <button class="btn btn-ghost" id="back">${t('nav.back')}</button>
      </div>`}`;

    const setErr = key => { phoneErr = key || ''; const e = $('#phone-error'); if (e) e.textContent = key ? t('phone.err.' + key) : ''; };

    if (!sent) {
      const input = $('#phone-input');
      const country = $('#phone-country');
      const upd = () => { $('#send').disabled = phoneBusy || !phoneOk(country.value, input.value); };
      country.onchange = () => {
        state.phoneCountry = country.value; save();
        $('#phone-prefix').textContent = '+' + countryOf(country.value).code; setErr(''); upd(); input.focus();
      };
      input.oninput = () => { state.phoneLocal = input.value; save(); setErr(''); upd(); };
      $('#send').onclick = async () => {
        if (!phoneOk(country.value, input.value)) { setErr('format'); return; }
        state.phone = fullPhone(country.value, input.value);
        phoneBusy = true; upd(); $('#send').textContent = t('phone.sending');
        try {
          const mode = await D108_BACKEND.sendPhoneCode(state.phone);
          phoneBusy = false; phoneErr = '';
          if (mode === 'done') { state.phoneVerifiedAt = new Date().toISOString(); go('next'); return; }
          state.phoneMode = mode; state.phoneSentAt = Date.now(); save(); renderPhone(app);
        } catch (e) {
          phoneBusy = false; setErr(D108_BACKEND.phoneError(e)); $('#send').textContent = t('phone.send'); upd();
        }
      };
      $('#back').onclick = () => { phoneErr = ''; if (phoneLoginOnly) { phoneLoginOnly = false; go(phoneReturn); } else go('done'); };
      upd();
      return;
    }

    const code = $('#code-input');
    const resend = $('#resend');
    const tick = () => {
      const left = Math.ceil((state.phoneSentAt + RESEND_SECONDS * 1000 - Date.now()) / 1000);
      resend.disabled = left > 0 || phoneBusy;
      resend.textContent = left > 0 ? t('phone.code.wait', { s: left }) : t('phone.code.resend');
      if (left <= 0) clearInterval(phoneTimer);
    };
    phoneTimer = setInterval(tick, 1000); tick();
    const upd = () => { $('#verify').disabled = phoneBusy || !/^\d{6}$/.test(code.value); };
    code.oninput = () => { code.value = code.value.replace(/\D/g, '').slice(0, 6); setErr(''); upd(); };
    $('#verify').onclick = async () => {
      phoneBusy = true; upd();
      try {
        await D108_BACKEND.verifyPhoneCode(state.phone, code.value, state.phoneMode, phoneLoginOnly ? null : state, I.current);
        phoneBusy = false; phoneErr = '';
        state.phoneVerifiedAt = new Date().toISOString(); clearInterval(phoneTimer);
        if (!phoneLoginOnly) { go('next'); return; }
        phoneLoginOnly = false;
        let row = null;
        try { row = await D108_BACKEND.loadProfile(); } catch (e) { /* нет связи — продолжим с тем, что есть */ }
        if (row) {
          applyProfile(row); state.phoneMode = 'restored';
          // открываем шаг, на котором человек остановился; если чего-то не хватает, render() сам приведёт к первому незаполненному шагу
          const steps = ['rules', 'consent', 'name', 'birth', 'intent', 'done', 'next'];
          go(steps.includes(row.progress_step) ? row.progress_step : 'next');
        }
        else { loginNotice = 'none'; go(phoneReturn === 'phone' ? 'rules' : phoneReturn); }
      } catch (e) {
        phoneBusy = false; setErr(D108_BACKEND.phoneError(e) === 'send' ? 'code' : D108_BACKEND.phoneError(e)); upd();
      }
    };
    resend.onclick = async () => {
      phoneBusy = true; tick();
      try {
        state.phoneMode = await D108_BACKEND.sendPhoneCode(state.phone);
        state.phoneSentAt = Date.now(); save(); setErr('');
      } catch (e) { setErr(D108_BACKEND.phoneError(e)); }
      phoneBusy = false; tick();
    };
    $('#change').onclick = () => { clearInterval(phoneTimer); state.phoneSentAt = 0; state.phoneMode = ''; phoneErr = ''; save(); renderPhone(app); };
    upd();
    setTimeout(() => code.focus(), 50);
  }

  // Счётчик «навстречу вам»: сохраняет анкету на сервере и сообщает о совпадениях без цифр
  let lastCount = null;
  function matchHtml(n) {
    if (n === 0) return `<p>${th('done.zero')}</p>`;
    if (n < (cfg.manyMatchesFrom || 6)) return `<p class="match-num">${th('done.few')}</p>`;
    return `<p class="match-num">${th('done.many')}</p>`;
  }
  function showMatches() {
    const box = $('#match-result');
    if (!box || !D108_BACKEND.enabled()) return;
    if (lastCount !== null) box.innerHTML = matchHtml(lastCount); // при смене языка — без нового запроса
    D108_BACKEND.saveAndCount(state, I.current).then(n => {
      const b = $('#match-result');
      if (!b) return;
      if (n === null) { b.hidden = true; return; }
      lastCount = n; b.innerHTML = matchHtml(n);
    });
  }

  // ---------- Рендер ----------
  function render() {
    I.setGender(state.gender); // окончания в текстах — по полу пользователя
    if (state.step === 'phone' && phoneLoginOnly) { renderChrome(); renderPhone($('#app')); return; }
    // не пускаем дальше, если предыдущие шаги не пройдены
    if (state.rulesChecked.length > RULES_COUNT) state.rulesChecked = state.rulesChecked.slice(0, RULES_COUNT);
    if (state.rule > RULES_COUNT - 1) state.rule = RULES_COUNT - 1;
    const allRules = state.rulesChecked.filter(Boolean).length === RULES_COUNT;
    if (state.step !== 'rules' && !allRules) { state.step = 'rules'; }
    if (['name', 'birth', 'intent', 'done', 'phone', 'next'].includes(state.step) && !(state.consentData && state.consentAge && state.consentAt)) state.step = 'consent';
    if (['birth', 'intent', 'done', 'phone', 'next'].includes(state.step) && (nameError(state.name) || !state.nameAccepted)) state.step = 'name';
    if (['intent', 'done', 'phone', 'next'].includes(state.step) && !birthOk()) state.step = 'birth';
    if (state.intent && !INTENTS.includes(state.intent)) state.intent = ''; // старые варианты сброшены
    if (state.intent2 && (!INTENTS.includes(state.intent2) || state.intent2 === state.intent || !state.intent)) state.intent2 = '';
    if (['done', 'phone', 'next'].includes(state.step) && !intentOk()) state.step = 'intent';
    if (['phone', 'next'].includes(state.step) && !state.confirmedAt) state.step = 'done';
    if (state.step === 'next' && !state.phoneVerifiedAt && D108_BACKEND.enabled()) state.step = 'phone';
    if (state.step !== 'phone') clearInterval(phoneTimer);

    renderChrome();
    const app = $('#app');
    ({ rules: renderRules, consent: renderConsent, name: renderName, birth: renderBirth, intent: renderIntent, done: renderDone, phone: renderPhone, next: renderNext }[state.step] || renderRules)(app);
    if (loginNotice) { // результат входа по номеру, если анкеты с ним ещё нет
      app.insertAdjacentHTML('afterbegin', `<div class="alert" role="alert"><p class="alert-title">${th('phone.login.none.title')}</p><p>${th('phone.login.none')}</p></div>`);
      loginNotice = '';
    }
  }

  I.load(() => { I.set(I.detect()); render(); });
})();
