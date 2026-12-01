import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStore } from "../hooks/useStore";
import { translateCategory } from "../utils/i18nHelpers";
import BackButton from "../components/BackButton";

const FREE_THRESHOLD = 999;
const SHIPPING_FEE = 79;

export default function CartPage() {
  const { cart, cartSubtotal, updateCartQuantity, removeFromCart, user } = useStore();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const delivery = cart.length === 0 || cartSubtotal >= FREE_THRESHOLD ? 0 : SHIPPING_FEE;
  const total = cartSubtotal + delivery;

  const handleProceedToCheckout = () => {
    if (!user) {
      // Save intent, then go to auth
      navigate("/auth?returnTo=/checkout");
    } else {
      navigate("/checkout");
    }
  };

  return (
    <div className="section">
      <div className="container">
        <BackButton fallbackTo="/shop" label={t("common.backToShop")} />
        <span className="eyebrow">{t("cart.eyebrow")}</span>
        <h1 className="serif" style={{ fontSize: "clamp(2.2rem, 3.8vw, 3.2rem)", margin: "8px 0 32px" }}>
          {t("cart.title")} ({cart.reduce((s, i) => s + i.quantity, 0)})
        </h1>

        {cart.length === 0 ? (
          <div className="panel" style={{ textAlign: "center", padding: "64px 24px" }}>
            <h2 className="serif" style={{ fontSize: "2rem", marginBottom: 10 }}>
              {t("cart.emptyTitle")}
            </h2>
            <p style={{ color: "var(--charcoal-soft)", marginBottom: 24 }}>
              {t("cart.emptyBody")}
            </p>
            <Link to="/shop" className="btn btn-primary">
              {t("cart.continueShopping")}
            </Link>
          </div>
        ) : (
          <div className="two-col-layout">
            <div style={{ display: "grid", gap: 16 }}>
              {cart.map((item) => (
                <div
                  key={item.id}
                  className="panel"
                  style={{
                    display: "grid",
                    gridTemplateColumns: "96px 1fr auto",
                    gap: 20,
                    alignItems: "center",
                    padding: 20,
                  }}
                >
                  <Link to={`/product/${item.id}`}>
                    <img
                      src={item.image || item.images?.[0] || "/images/fallback-product.svg"}
                      alt={item.product_name}
                      style={{
                        width: 96,
                        height: 96,
                        objectFit: "cover",
                        background: "var(--beige)",
                        border: "1px solid var(--border)",
                      }}
                    />
                  </Link>

                  <div>
                    <span className="eyebrow">{translateCategory(item.category, t)}</span>
                    <Link to={`/product/${item.id}`}>
                      <h3 className="serif" style={{ fontSize: "1.4rem", margin: "4px 0" }}>
                        {item.product_name}
                      </h3>
                    </Link>
                    <p style={{ fontSize: "0.84rem", color: "var(--charcoal-soft)", margin: "0 0 12px" }}>
                      By {item.seller_name} · ₹{Number(item.price).toLocaleString("en-IN")} each
                    </p>
                    <div className="qty-control">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.id, item.quantity - 1)}
                      >
                        −
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.id, item.quantity + 1)}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div style={{ textAlign: "right", display: "grid", gap: 12, justifyItems: "end" }}>
                    <strong style={{ fontSize: "1.05rem" }}>
                      ₹{(Number(item.price) * item.quantity).toLocaleString("en-IN")}
                    </strong>
                    <button
                      type="button"
                      className="icon-action"
                      onClick={() => removeFromCart(item.id)}
                      aria-label={`Remove ${item.product_name}`}
                      style={{ color: "var(--charcoal-soft)" }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <aside className="panel">
              <h2 className="serif" style={{ fontSize: "1.7rem", marginBottom: 18 }}>
                Order Summary
              </h2>
              <div className="summary-row">
                <span>Subtotal</span>
                <strong>₹{cartSubtotal.toLocaleString("en-IN")}</strong>
              </div>
              <div className="summary-row">
                <span>Estimated Delivery</span>
                <strong>{delivery === 0 ? "Complimentary" : `₹${delivery}`}</strong>
              </div>
              {delivery > 0 && (
                <p style={{ fontSize: "0.8rem", color: "var(--sage)", marginTop: 6 }}>
                  Add ₹{(FREE_THRESHOLD - cartSubtotal).toLocaleString("en-IN")} more for complimentary shipping.
                </p>
              )}
              <div className="summary-row summary-total">
                <span>Total</span>
                <span>₹{total.toLocaleString("en-IN")}</span>
              </div>

              <div style={{ display: "grid", gap: 10, marginTop: 22 }}>
                <button type="button" onClick={handleProceedToCheckout} className="btn btn-primary btn-full">
                  Proceed to Checkout <ArrowRight size={15} />
                </button>
                <Link to="/shop" className="btn btn-secondary btn-full">
                  Continue Shopping
                </Link>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
