import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  Maximize2,
  Star,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";
import { translateCategory } from "../utils/i18nHelpers";
import ProductCard from "../components/ProductCard";
import BackButton from "../components/BackButton";
import { useTranslation } from "react-i18next";

export default function ProductDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { addToCart, toggleWishlist, isWishlisted, user, notify } = useStore();

  const [product, setProduct] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [imgIdx, setImgIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadDetail() {
      try {
        setLoading(true);
        setError("");
        setImgIdx(0);
        setQty(1);
        setLightboxOpen(false);
        setZoomed(false);

        const res = await api.getProduct(id);
        if (!active) return;
        setProduct(res.product);
        setReviews(res.reviews || []);
        setRelated(res.related || []);
      } catch (err) {
        if (active) setError(err.message || "Product could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDetail();
    window.scrollTo({ top: 0, behavior: "smooth" });
    return () => {
      active = false;
    };
  }, [id]);

  const images = product?.images?.length
    ? product.images
    : [product?.image || "/images/fallback-product.svg"];

  const stepImage = (dir) => {
    if (images.length <= 1) return;
    setZoomed(false);
    setImgIdx((curr) =>
      dir === "next" ? (curr + 1) % images.length : (curr - 1 + images.length) % images.length
    );
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (!lightboxOpen) return;
      if (e.key === "Escape") {
        setLightboxOpen(false);
        setZoomed(false);
      }
      if (e.key === "ArrowRight") stepImage("next");
      if (e.key === "ArrowLeft") stepImage("prev");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const handleBuyNow = async () => {
    if (!user) {
      // Send them to auth, remembering they want to buy this product
      navigate(`/auth?returnTo=/product/${id}&buyNow=1&qty=${qty}`);
      return;
    }
    await addToCart(product, qty);
    navigate("/checkout");
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate("/login");
      return;
    }
    try {
      setSubmittingReview(true);
      const res = await api.createReview(product.id, { rating, comment });
      setReviews(res.reviews || []);
      setComment("");
      notify("Thank you for sharing your review.");
    } catch (err) {
      notify(err.message || "Could not submit review.", "error");
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="section">
        <div className="container">Loading piece details...</div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="section">
        <div className="container panel" style={{ textAlign: "center", padding: 48 }}>
          <h2 className="serif" style={{ fontSize: "2rem" }}>Product Unavailable</h2>
          <p style={{ color: "var(--charcoal-soft)", margin: "12px 0 24px" }}>{error}</p>
          <Link to="/shop" className="btn btn-primary">Return to Shop</Link>
        </div>
      </div>
    );
  }

  const outOfStock = Number(product.stock) <= 0;
  const wishlisted = isWishlisted(product.id);

  return (
    <div className="section">
      <div className="container">
        <BackButton fallbackTo="/shop" label={t("common.backToShop")} />
        <div style={{ marginBottom: 24, fontSize: "0.84rem", color: "var(--charcoal-soft)" }}>
          <Link to="/">Home</Link> / <Link to="/shop">{t("nav.shopAll")}</Link> /{" "}
          <Link to={`/shop?category=${encodeURIComponent(product.category)}`}>
            {translateCategory(product.category, t)}
          </Link>{" "}
          / <span style={{ color: "var(--charcoal)" }}>{product.product_name}</span>
        </div>

        <div className="detail-grid">
          {/* Gallery */}
          <div>
            <div className="gallery-main">
              <img
                src={images[imgIdx]}
                alt={`${product.product_name} view ${imgIdx + 1}`}
                onClick={() => setLightboxOpen(true)}
                onError={(e) => {
                  e.currentTarget.src = "/images/fallback-product.svg";
                }}
              />

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    className="gallery-arrow prev"
                    aria-label="Previous image"
                    onClick={() => stepImage("prev")}
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <button
                    type="button"
                    className="gallery-arrow next"
                    aria-label="Next image"
                    onClick={() => stepImage("next")}
                  >
                    <ChevronRight size={20} />
                  </button>
                </>
              )}

              <button
                type="button"
                aria-label="Zoom image"
                onClick={() => setLightboxOpen(true)}
                style={{
                  position: "absolute",
                  right: 14,
                  bottom: 14,
                  background: "rgba(248, 246, 241, 0.94)",
                  border: "1px solid var(--border)",
                  padding: "7px 12px",
                  fontSize: "0.74rem",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  cursor: "pointer",
                }}
              >
                <Maximize2 size={13} /> Zoom ({imgIdx + 1}/{images.length})
              </button>
            </div>

            {images.length > 1 && (
              <div className="gallery-thumbs">
                {images.map((src, idx) => (
                  <button
                    type="button"
                    key={`${product.id}-thumb-${idx}`}
                    className={`gallery-thumb ${imgIdx === idx ? "active" : ""}`}
                    onClick={() => setImgIdx(idx)}
                    aria-label={`View angle ${idx + 1}`}
                  >
                    <img
                      src={src}
                      alt={`${product.product_name} thumbnail ${idx + 1}`}
                      onError={(e) => {
                        e.currentTarget.src = "/images/fallback-product.svg";
                      }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Details */}
          <div>
            <span className="eyebrow">{product.category}</span>
            <h1 className="serif" style={{ fontSize: "clamp(2.1rem, 3.6vw, 3rem)", margin: "10px 0 14px" }}>
              {product.product_name}
            </h1>

            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 20 }}>
              <span style={{ fontSize: "1.5rem", fontWeight: 600 }}>
                ₹{Number(product.price).toLocaleString("en-IN")}
              </span>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  fontSize: "0.86rem",
                  color: "var(--charcoal-soft)",
                }}
              >
                <Star size={14} fill="#B77C78" color="#B77C78" />
                {product.avg_rating} ({product.review_count || reviews.length} reviews)
              </span>
            </div>

            <p style={{ color: "var(--charcoal-soft)", fontSize: "1rem", marginBottom: 24 }}>
              {product.description}
            </p>

            <div
              style={{
                padding: "16px 18px",
                background: "var(--white)",
                border: "1px solid var(--border)",
                marginBottom: 24,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <span className="eyebrow">Artisan Studio</span>
                  <h3 className="serif" style={{ fontSize: "1.35rem", marginTop: 4 }}>
                    {product.seller_name}
                  </h3>
                </div>
                <span style={{ fontSize: "0.8rem", color: "var(--charcoal-soft)", display: "inline-flex", alignItems: "center", gap: 4 }}>
                  <MapPin size={14} /> {product.seller_location}
                </span>
              </div>
              {product.seller_bio && (
                <p style={{ fontSize: "0.86rem", color: "var(--charcoal-soft)", margin: "8px 0 0" }}>
                  {product.seller_bio}
                </p>
              )}
            </div>

            <p style={{ fontSize: "0.88rem", marginBottom: 18 }}>
              <strong>Availability:</strong>{" "}
              {outOfStock ? (
                <span style={{ color: "var(--rose-deep)" }}>Currently Out of Stock</span>
              ) : (
                <span style={{ color: "#3f4635" }}>{product.stock} ready to ship</span>
              )}
            </p>

            {!outOfStock && (
              <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 14 }}>
                <div className="qty-control">
                  <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))}>
                    −
                  </button>
                  <span>{qty}</span>
                  <button
                    type="button"
                    onClick={() => setQty((q) => Math.min(product.stock, q + 1))}
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  onClick={() => addToCart(product, qty)}
                >
                  Add to Bag
                </button>

                <button
                  type="button"
                  className="btn btn-secondary"
                  aria-label="Wishlist"
                  onClick={() => toggleWishlist(product)}
                  style={{ padding: "13px 16px" }}
                >
                  <Heart size={16} fill={wishlisted ? "currentColor" : "none"} />
                </button>
              </div>
            )}

            {!outOfStock && (
              <button type="button" className="btn btn-rose btn-full" onClick={handleBuyNow}>
                Buy Now
              </button>
            )}

            <div
              style={{
                marginTop: 26,
                paddingTop: 18,
                borderTop: "1px solid var(--border)",
                fontSize: "0.84rem",
                color: "var(--charcoal-soft)",
                display: "grid",
                gap: 6,
              }}
            >
              <span>• Free pan-India shipping on orders ₹999 and above</span>
              <span>• Handcrafted in small lots; slight natural variations celebrate authenticity</span>
            </div>
          </div>
        </div>

        {/* Reviews Section */}
        <section style={{ marginTop: 72, paddingTop: 48, borderTop: "1px solid var(--border)" }}>
          <div className="two-col-layout">
            <div>
              <span className="eyebrow">Customer Impressions</span>
              <h2 className="serif" style={{ fontSize: "2.1rem", margin: "8px 0 24px" }}>
                Reviews ({reviews.length})
              </h2>
              {reviews.length === 0 ? (
                <p style={{ color: "var(--charcoal-soft)" }}>
                  No reviews yet for this piece. Share your experience if you have tried it!
                </p>
              ) : (
                <div style={{ display: "grid", gap: 16 }}>
                  {reviews.map((rev) => (
                    <div key={rev.id} className="panel" style={{ padding: 20 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                        <strong>{rev.reviewer_name}</strong>
                        <span style={{ fontSize: "0.84rem" }}>{"★".repeat(rev.rating)}</span>
                      </div>
                      <p style={{ margin: 0, color: "var(--charcoal-soft)", fontSize: "0.92rem" }}>
                        {rev.comment}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="panel">
              <h3 className="serif" style={{ fontSize: "1.55rem", marginBottom: 14 }}>
                Write a Review
              </h3>
              <form onSubmit={handleReviewSubmit}>
                <div className="field">
                  <label>Rating</label>
                  <select
                    className="select"
                    value={rating}
                    onChange={(e) => setRating(Number(e.target.value))}
                  >
                    <option value={5}>5 — Exceptional</option>
                    <option value={4}>4 — Very Good</option>
                    <option value={3}>3 — Good</option>
                    <option value={2}>2 — Fair</option>
                    <option value={1}>1 — Needs Improvement</option>
                  </select>
                </div>
                <div className="field">
                  <label>Your Note</label>
                  <textarea
                    className="textarea"
                    required
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share the craft quality, aroma, or gifting experience..."
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-primary btn-full"
                  disabled={submittingReview}
                >
                  {user ? (submittingReview ? "Submitting..." : "Post Review") : "Sign In to Review"}
                </button>
              </form>
            </div>
          </div>
        </section>

        {/* Related Products */}
        {related.length > 0 && (
          <section style={{ marginTop: 72, paddingTop: 48, borderTop: "1px solid var(--border)" }}>
            <span className="eyebrow">You May Also Like</span>
            <h2 className="serif" style={{ fontSize: "2.2rem", margin: "8px 0 28px" }}>
              Related Creations
            </h2>
            <div className="product-grid">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Lightbox Image Viewer */}
      {lightboxOpen && (
        <div
          className="lightbox-backdrop"
          onClick={() => {
            setLightboxOpen(false);
            setZoomed(false);
          }}
        >
          <div
            style={{ position: "absolute", top: 20, right: 20, display: "flex", gap: 10 }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="btn btn-light btn-sm"
              onClick={() => setZoomed((z) => !z)}
            >
              {zoomed ? <ZoomOut size={15} /> : <ZoomIn size={15} />}
              {zoomed ? "Reset Zoom" : "Zoom In"}
            </button>
            <button
              type="button"
              className="btn btn-light btn-sm"
              onClick={() => {
                setLightboxOpen(false);
                setZoomed(false);
              }}
            >
              <X size={16} />
            </button>
          </div>

          {images.length > 1 && (
            <button
              type="button"
              className="gallery-arrow prev"
              onClick={(e) => {
                e.stopPropagation();
                stepImage("prev");
              }}
            >
              <ChevronLeft size={22} />
            </button>
          )}

          <img
            src={images[imgIdx]}
            alt={product.product_name}
            className={`lightbox-image ${zoomed ? "zoomed" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              setZoomed((z) => !z);
            }}
          />

          {images.length > 1 && (
            <button
              type="button"
              className="gallery-arrow next"
              onClick={(e) => {
                e.stopPropagation();
                stepImage("next");
              }}
            >
              <ChevronRight size={22} />
            </button>
          )}

          <p style={{ color: "rgba(248, 246, 241, 0.8)", fontSize: "0.85rem", marginTop: 18 }}>
            {product.product_name} · Image {imgIdx + 1} of {images.length} · Click image to{" "}
            {zoomed ? "zoom out" : "zoom in"}
          </p>
        </div>
      )}
    </div>
  );
}
