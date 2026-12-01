import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Eye, Heart, ShoppingBag } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStore } from "../hooks/useStore";
import { translateCategory } from "../utils/i18nHelpers";

export default function ProductCard({ product }) {
  const { addToCart, toggleWishlist, isWishlisted, setQuickViewProduct } = useStore();
  const { t } = useTranslation();
  const [hovered, setHovered] = useState(false);
  const navigate = useNavigate();

  const images = product.images?.length ? product.images : [product.image];
  const displaySrc = hovered && images[1] ? images[1] : images[0] || "/images/fallback-product.svg";
  const wishlisted = isWishlisted(product.id);
  const outOfStock = Number(product.stock) <= 0;

  return (
    <article className="product-card">
      <div
        className="product-card-media"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onClick={() => navigate(`/product/${product.id}`)}
      >
        <img
          src={displaySrc}
          alt={product.product_name}
          onError={(e) => {
            e.currentTarget.src = "/images/fallback-product.svg";
          }}
        />

        {outOfStock ? (
          <span className="product-badge out">{t("common.outOfStock")}</span>
        ) : product.is_best_seller ? (
          <span className="product-badge">{t("home.bestSellersTitle")}</span>
        ) : product.is_new_arrival ? (
          <span className="product-badge">{t("home.newArrivalsTitle")}</span>
        ) : null}

        <button
          type="button"
          className={`wishlist-fab ${wishlisted ? "active" : ""}`}
          aria-label={t("common.wishlist")}
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product);
          }}
        >
          <Heart size={15} fill={wishlisted ? "currentColor" : "none"} />
        </button>

        <div className="product-hover-bar" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="quick-btn"
            disabled={outOfStock}
            onClick={() => addToCart(product, 1)}
          >
            <ShoppingBag size={13} style={{ marginRight: 5, verticalAlign: "-2px" }} />
            {outOfStock ? t("common.outOfStock") : t("common.addToBag")}
          </button>
          <button
            type="button"
            className="quick-btn"
            aria-label={t("common.quickView")}
            onClick={() => setQuickViewProduct(product)}
          >
            <Eye size={14} />
          </button>
        </div>
      </div>

      <div className="product-card-body">
        <span className="product-card-cat">{translateCategory(product.category, t)}</span>
        <h3
          className="product-card-title"
          onClick={() => navigate(`/product/${product.id}`)}
        >
          {product.product_name}
        </h3>
        <span className="product-card-seller">
          {t("common.by")} {product.seller_name}
        </span>
        <div className="product-card-footer">
          <span className="price-tag">₹{Number(product.price).toLocaleString("en-IN")}</span>
          <span style={{ fontSize: "0.75rem", color: "var(--charcoal-soft)" }}>
            {images.length > 1 ? `${images.length} views` : ""}
          </span>
        </div>
      </div>
    </article>
  );
}
