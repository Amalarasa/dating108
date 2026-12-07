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

  // Если совпадений меньше этого числа (но больше 0), точное число не показываем —
  // чтобы на вебинаре нельзя было догадаться, о ком речь.
  minShownMatches: 3
};
