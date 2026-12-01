import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";
import kn from "./locales/kn.json";
import hi from "./locales/hi.json";

export const LANGUAGE_STORAGE_KEY = "shetrade_language";
export const LANGUAGE_SESSION_KEY = "shetrade_lang_session";

export const SUPPORTED_LANGUAGES = [
  { code: "en", label: "English", shortLabel: "EN" },
  { code: "kn", label: "ಕನ್ನಡ", shortLabel: "ಕನ್ನಡ" },
  { code: "hi", label: "हिन्दी", shortLabel: "हिन्दी" },
];

export function getSavedLanguage() {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (saved && ["en", "kn", "hi"].includes(saved)) return saved;
  } catch {
    // Ignore storage read errors
  }
  return "en";
}

export function getOrCreateLanguageSessionId() {
  try {
    let sid = localStorage.getItem(LANGUAGE_SESSION_KEY);
    if (!sid) {
      sid = `lang_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(LANGUAGE_SESSION_KEY, sid);
    }
    return sid;
  } catch {
    return "";
  }
}

const initialLanguage = getSavedLanguage();

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    kn: { translation: kn },
    hi: { translation: hi },
  },
  lng: initialLanguage,
  fallbackLng: "en",
  interpolation: {
    escapeValue: false,
  },
});

if (typeof document !== "undefined") {
  document.documentElement.lang = initialLanguage;
}

i18n.on("languageChanged", (lng) => {
  const normalized = ["en", "kn", "hi"].includes(lng) ? lng : "en";
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage write errors
  }
  if (typeof document !== "undefined") {
    document.documentElement.lang = normalized;
  }
});

export default i18n;
