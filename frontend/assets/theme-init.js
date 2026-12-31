    (() => {
      const STORAGE_KEY = "qihangstudio-theme";
      let preference = "system";
      try {
        preference = localStorage.getItem(STORAGE_KEY) || "system";
      } catch (_) {}
      const systemDark =
        window.matchMedia &&
        window.matchMedia("(prefers-color-scheme: dark)").matches;
      const resolved =
        preference === "system"
          ? (systemDark ? "dark" : "light")
          : preference;
      document.documentElement.dataset.theme = resolved;
      document.documentElement.dataset.themePreference = preference;
    })();

// Resolve language before the first paint, including links opened on another device.
(() => {
  const tags = { en: 'en', zh: 'zh-CN', 'zh-Hant': 'zh-Hant', ja: 'ja', fr: 'fr' };
  const aliases = { 'zh-CN': 'zh', 'zh-Hans': 'zh', 'zh-TW': 'zh-Hant', 'zh-HK': 'zh-Hant' };
  const normalize = value => Object.hasOwn(tags, value) ? value :
    Object.hasOwn(aliases, value) ? aliases[value] : null;
  const requested = normalize(new URLSearchParams(location.search).get('locale'));
  const key = 'qihangstudio-language';
  let language = requested;
  try {
    if (requested) localStorage.setItem(key, requested);
    else language = normalize(localStorage.getItem(key));
  } catch {}
  for (const tag of navigator.languages?.length ? navigator.languages : [navigator.language || 'en']) {
    if (language) break;
    language = normalize(tag) || (/^zh-(Hant|TW|HK|MO)\b/i.test(tag) ? 'zh-Hant' : normalize(tag.split('-')[0]));
  }
  const root = document.documentElement;
  root.lang = tags[language || 'en'];
  if (root.lang !== 'en') {
    root.dataset.localizing = '';
    const reveal = () => delete root.dataset.localizing;
    document.addEventListener('DOMContentLoaded', reveal, { once: true });
  }
})();
