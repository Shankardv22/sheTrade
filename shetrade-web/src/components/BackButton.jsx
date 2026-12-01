import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";

export default function BackButton({ fallbackTo = "/", label = "" }) {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const handleBack = () => {
    const historyIdx = window.history?.state?.idx ?? 0;
    if (historyIdx > 0 || window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(fallbackTo);
    }
  };

  return (
    <div className="back-nav-wrap">
      <button
        type="button"
        onClick={handleBack}
        className="back-btn"
        data-testid="global-back-button"
        aria-label={label || t("common.back")}
      >
        <ArrowLeft size={16} strokeWidth={1.6} />
        <span>{label || t("common.back")}</span>
      </button>
    </div>
  );
}
