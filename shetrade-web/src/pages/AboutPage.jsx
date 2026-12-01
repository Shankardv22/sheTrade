import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "../services/api";
import BackButton from "../components/BackButton";

export default function AboutPage() {
  const { t } = useTranslation();
  const [artisans, setArtisans] = useState([]);

  useEffect(() => {
    api
      .getArtisans()
      .then((res) => setArtisans(res.artisans || []))
      .catch(() => {});
  }, []);

  return (
    <div>
      <div className="container">
        <BackButton fallbackTo="/" />
      </div>
      <section className="editorial-split">
        <div className="editorial-split-body">
          <span className="eyebrow">{t("home.storiesEyebrow")}</span>
          <h1>{t("home.storiesTitle")}</h1>
          <p>{t("home.storiesBody")}</p>
          <Link to="/register?role=seller" className="btn btn-primary">
            {t("nav.becomeSeller")}
          </Link>
        </div>
        <div className="editorial-split-media">
          <img src="/images/seller-story.jpg" alt="Woman artisan preparing handmade orders" />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-header">
            <div>
              <span className="eyebrow">{t("product.verifiedMaker")}</span>
              <h2>{t("home.storiesTitle")}</h2>
            </div>
          </div>

          <div className="testimonials-grid">
            {artisans.map((art) => (
              <div key={art.seller_id} className="panel">
                <span className="eyebrow">{art.craft_category || "Artisan Studio"}</span>
                <h3 className="serif" style={{ fontSize: "1.65rem", margin: "8px 0 6px" }}>
                  {art.brand_name}
                </h3>
                <p style={{ fontSize: "0.84rem", color: "var(--rose-deep)", marginBottom: 12 }}>
                  {art.tagline}
                </p>
                <p style={{ color: "var(--charcoal-soft)", fontSize: "0.92rem", marginBottom: 16 }}>
                  {art.bio}
                </p>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", color: "var(--charcoal-soft)" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <MapPin size={13} /> {art.location}
                  </span>
                  <span>{art.product_count} products</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
