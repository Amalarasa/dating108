/**
 * Dating 108 — настройки сайта
 *
 * Чтобы добавить язык:
 *   1. Скопируйте lang/en.js в lang/<код>.js (например lang/de.js)
 *   2. Переведите строки и поменяйте code / name в начале файла
 *   3. Добавьте код языка в список languages ниже
 * Подробно: docs/ADD_LANGUAGE.md
 */
window.D108_CONFIG = {
  version: '0.3',
  defaultLanguage: 'ru',
  fallbackLanguage: 'en',
  languages: ['ru', 'en', 'nb'],
  minAge: 18,
  maxAge: 100,
  storageKey: 'd108_state_v1',
  langStorageKey: 'd108_lang',

  // Сервер (Supabase). Пусто — сайт работает без сервера и без счётчика совпадений.
  // supabaseKey — публичный ключ (Publishable key / anon key). Секретный ключ сюда НЕ вписывать.
  supabaseUrl: 'https://hnsajshfjvusdexeflha.supabase.co',
  supabaseKey: 'sb_publishable_NWM0CYXyW5qYFdKWSjaUjg_xN9pHOKK',

  // CAPTCHA Cloudflare Turnstile (виджет «Dating 108»): открытый ключ сайта.
  // Секретный ключ Turnstile хранится только в Supabase → Auth → Attack Protection.
  turnstileSiteKey: '0x4AAAAAAGmnsZoc6wMQT62k',

  // Счётчик совпадений без цифр (решение владельца 08.12.2026):
  // 0 — «пока нет, оставьте анкету»; от 1 до (manyMatchesFrom − 1) — «уже идут первые…»;
  // от manyMatchesFrom — «интересуются многие…». Точное число участнику не показывается.
  manyMatchesFrom: 6
};
