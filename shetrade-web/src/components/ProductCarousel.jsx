import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight, ShoppingBag } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStore } from "../hooks/useStore";
import { translateCategory } from "../utils/i18nHelpers";

export default function ProductCarousel({ products = [] }) {
  const { addToCart } = useStore();
  const { t } = useTranslation();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef(null);

  const slides = products.slice(0, 8);
  const count = slides.length;

  useEffect(() => {
    if (count <= 1 || paused) return undefined;
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % count);
    }, 3500);
    return () => clearInterval(timer);
  }, [count, paused]);

  if (!count) return null;
  const safeIndex = index >= count ? 0 : index;

  const goPrev = () => setIndex((prev) => (prev - 1 + count) % count);
  const goNext = () => setIndex((prev) => (prev + 1) % count);

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    setPaused(true);
  };

  const handleTouchEnd = (e) => {
    const startX = touchStartX.current;
    const endX = e.changedTouches[0]?.clientX;
    if (startX !== null && typeof endX === "number") {
      const diff = startX - endX;
      if (diff > 40) goNext();
      else if (diff < -40) goPrev();
    }
    touchStartX.current = null;
    setPaused(false);
  };

  return (
    <section className="carousel-section">
      <div className="container">
        <div className="section-header" style={{ marginBottom: 24 }}>
          <div>
            <span className="eyebrow">{t("home.carouselEyebrow")}</span>
            <h2>{t("home.carouselTitle")}</h2>
          </div>
          <span style={{ fontSize: "0.82rem", color: "var(--charcoal-soft)" }}>
            {t("home.carouselPause")} · {safeIndex + 1} / {count}
          </span>
        </div>

        <div
          className="carousel-shell"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div
            className="carousel-track"
            style={{ transform: `translateX(-${safeIndex * 100}%)` }}
          >
            {slides.map((item) => {
              const imgSrc = item.images?.[0] || item.image || "/images/fallback-product.svg";
              return (
                <div className="carousel-slide" key={item.id}>
                  <Link to={`/product/${item.id}`} className="carousel-slide-media">
                    <img
                      src={imgSrc}
                      alt={item.product_name}
                      onError={(e) => {
                        e.currentTarget.src = "/images/fallback-product.svg";
                      }}
                    />
                  </Link>
                  <div className="carousel-slide-body">
                    <span className="eyebrow">
                      {translateCategory(item.parent_category || item.category, t)} ·{" "}
                      {translateCategory(item.category, t)}
                    </span>
                    <h3 style={{ fontSize: "clamp(1.6rem, 2.8vw, 2.2rem)" }}>
                      {item.product_name}
                    </h3>
                    <p style={{ margin: 0, color: "var(--charcoal-soft)", lineHeight: 1.65 }}>
                      {item.description}
                    </p>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "baseline",
                        gap: 14,
                        flexWrap: "wrap",
                      }}
                    >
                      <strong className="price-tag" style={{ fontSize: "1.35rem" }}>
                        ₹{Number(item.price).toLocaleString("en-IN")}
                      </strong>
                      <span style={{ fontSize: "0.86rem", color: "var(--charcoal-soft)" }}>
                        {t("common.by")} {item.seller_name}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 6 }}>
                      <Link to={`/product/${item.id}`} className="btn btn-primary">
                        {t("common.viewProduct")} <ArrowRight size={15} />
                      </Link>
                      <button
                        type="button"
                        className="btn btn-outline"
                        disabled={Number(item.stock) <= 0}
                        onClick={() => addToCart(item, 1)}
                      >
                        <ShoppingBag size={15} />{" "}
                        {Number(item.stock) <= 0 ? t("common.outOfStock") : t("common.addToBag")}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="carousel-controls">
            <div className="carousel-dots" role="tablist" aria-label="Carousel slides">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === safeIndex}
                  aria-label={`Slide ${idx + 1}`}
                  className={`carousel-dot ${idx === safeIndex ? "active" : ""}`}
                  onClick={() => setIndex(idx)}
                />
              ))}
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <button
                type="button"
                className="carousel-arrow-btn"
                onClick={goPrev}
                aria-label="Previous slide"
              >
                <ChevronLeft size={18} />
              </button>
              <button
                type="button"
                className="carousel-arrow-btn"
                onClick={goNext}
                aria-label="Next slide"
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
