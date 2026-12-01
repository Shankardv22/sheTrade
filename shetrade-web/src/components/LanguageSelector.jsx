import { Globe } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  SUPPORTED_LANGUAGES,
  getOrCreateLanguageSessionId,
} from "../i18n";
import { api } from "../services/api";

export default function LanguageSelector({ variant = "light", compact = false }) {
  const { i18n, t } = useTranslation();
  const activeLang = ["en", "kn", "hi"].includes(i18n.language) ? i18n.language : "en";

  const handleChange = async (e) => {
    const nextLang = e.target.value;
    await i18n.changeLanguage(nextLang);
    const sessionId = getOrCreateLanguageSessionId();
    api.saveLanguagePreference(nextLang, sessionId).catch(() => {});
  };

  const isDark = variant === "dark";

  return (
    <label
      className={`lang-selector ${isDark ? "lang-selector--dark" : ""} ${
        compact ? "lang-selector--compact" : ""
      }`}
      aria-label={t("languages.label")}
    >
      <Globe size={14} strokeWidth={1.6} aria-hidden="true" />
      {!compact && <span className="lang-selector-label">{t("languages.label")}</span>}
      <select
        value={activeLang}
        onChange={handleChange}
        aria-label={t("languages.label")}
        data-testid="language-selector"
      >
        {SUPPORTED_LANGUAGES.map((lang) => (
          <option key={lang.code} value={lang.code}>
            {lang.label}
          </option>
        ))}
      </select>
    </label>
  );
}
