import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2, Package, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";
import BackButton from "../components/BackButton";

const FREE_THRESHOLD = 999;
const SHIPPING_FEE = 79;

export default function CheckoutPage() {
  const { cart, cartSubtotal, user, clearCartLocal, notify } = useStore();
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  // All useState hooks must be declared before any conditional return
  const [form, setForm] = useState({
    customer_name: "",
    customer_phone: "",
    customer_email: "",
    delivery_address: "",
    city: "",
    state: "",
    pin_code: "",
    notes: "",
    save_address: false,
  });

  /* ── Sync form with user data once user is available ── */
  useEffect(() => {
    if (!user) return;
    setForm(prev => ({
      ...prev,
      customer_name: prev.customer_name || user.name || "",
      customer_phone: prev.customer_phone || user.phone || "",
      customer_email: prev.customer_email || user.email || "",
      save_address: true,
    }));
  }, [user]);

  /* ── Redirect to auth if not logged in ── */
  useEffect(() => {
    if (!user) navigate("/auth?returnTo=/checkout");
  }, [user, navigate]);

  useEffect(() => {
    if (!user) return;
    api
      .getAddresses()
      .then((res) => {
        if (res.success && res.addresses?.length) {
          setSavedAddresses(res.addresses);
          const def = res.addresses.find((a) => a.is_default) || res.addresses[0];
          setForm((prev) => ({
            ...prev,
            customer_name: def.full_name || user.name || "",
            customer_phone: def.phone || user.phone || "",
            customer_email: def.email || user.email || "",
            delivery_address: def.address_line,
            city: def.city,
            state: def.state,
            pin_code: def.pin_code,
          }));
        }
      })
      .catch(() => {});
  }, [user]);

  // Guard: render nothing while navigation to /auth is in-flight
  if (!user) return null;

  const delivery = cartSubtotal >= FREE_THRESHOLD ? 0 : SHIPPING_FEE;
  const total = cartSubtotal + delivery;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (cart.length === 0) {
      notify("Your bag is empty.", "error");
      return;
    }
    try {
      setSubmitting(true);
      const res = await api.createOrder({
        ...form,
        items: cart.map((item) => ({
          product_id: item.id,
          quantity: item.quantity,
        })),
      });
      setConfirmedOrder(res.order);
      clearCartLocal();
      notify("Order placed! You'll receive a confirmation shortly.");
    } catch (err) {
      notify(err.message || "Could not place order.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <div className="section">
        <div className="container" style={{ maxWidth: 700 }}>
          <div style={{
            background: "#fff", borderRadius: 20, padding: "52px 36px",
            textAlign: "center", boxShadow: "0 8px 40px rgba(84,20,95,0.1)",
            border: "1px solid rgba(232,62,140,0.1)"
          }}>
            {/* Success icon */}
            <div style={{
              width: 80, height: 80, borderRadius: "50%",
              background: "linear-gradient(135deg,#FCE7F3,#F8C8E8)",
              display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 20px"
            }}>
              <CheckCircle2 size={40} color="#E83E8C" />
            </div>

            <span className="eyebrow" style={{ color: "#E83E8C" }}>Order Confirmed</span>
            <h1 className="serif" style={{ fontSize: "2.4rem", color: "#35133D", margin: "10px 0 6px" }}>
              Thank you, {form.customer_name.split(" ")[0]}! 🎉
            </h1>
            <p style={{ color: "#6b6b6b", marginBottom: 8 }}>
              Your order <strong style={{ color: "#54145F" }}>#{confirmedOrder.order_number}</strong> has been placed successfully.
            </p>
            <p style={{ color: "#6b6b6b", fontSize: "0.9rem", marginBottom: 24 }}>
              Delivering to: {form.delivery_address}, {form.city}, {form.state} – {form.pin_code}
            </p>

            {/* Items */}
            <div style={{ background: "#FFFAFD", borderRadius: 12, padding: "16px 20px", marginBottom: 24, textAlign: "left" }}>
              <p style={{ fontSize: "0.78rem", fontWeight: 700, color: "#54145F", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 12 }}>
                Your Items
              </p>
              {(confirmedOrder.items || []).map(item => (
                <div key={item.product_id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid rgba(84,20,95,0.08)" }}>
                  <span style={{ fontSize: "0.9rem", color: "#35133D" }}>{item.product_name} × {item.quantity}</span>
                  <strong style={{ color: "#54145F" }}>₹{(item.price * item.quantity).toLocaleString("en-IN")}</strong>
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid rgba(84,20,95,0.08)" }}>
                <span style={{ fontSize: "0.9rem", color: "#6b6b6b" }}>Delivery</span>
                <span style={{ color: "#6b6b6b" }}>
                  {confirmedOrder.delivery_charge === 0 ? "Complimentary" : `₹${confirmedOrder.delivery_charge}`}
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", padding: "12px 0 4px", fontWeight: 700 }}>
                <span style={{ color: "#35133D" }}>Total Paid</span>
                <span style={{ color: "#E83E8C", fontSize: "1.1rem" }}>₹{confirmedOrder.total_amount.toLocaleString("en-IN")}</span>
              </div>
            </div>

            {/* Payment note */}
            <div style={{ background: "rgba(232,62,140,0.06)", border: "1px solid rgba(232,62,140,0.15)", borderRadius: 10, padding: "12px 16px", marginBottom: 28, fontSize: "0.84rem", color: "#6b6b6b", textAlign: "left" }}>
              <ShieldCheck size={16} style={{ verticalAlign: "-3px", marginRight: 6, color: "#E83E8C" }} />
              <strong>Payment Method:</strong> {confirmedOrder.payment_status === "pending" ? "Cash on Delivery" : confirmedOrder.payment_status}
            </div>

            <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
              {user && (
                <Link to="/account?tab=orders" className="btn btn-primary">
                  <Package size={16} /> Track My Order
                </Link>
              )}
              <Link to="/shop" className="btn btn-secondary">Continue Shopping</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="section">
      <div className="container">
        <BackButton fallbackTo="/cart" />
        <span className="eyebrow">{t("checkout.eyebrow")}</span>
        <h1 className="serif" style={{ fontSize: "clamp(2.2rem, 3.8vw, 3.2rem)", margin: "8px 0 28px" }}>
          {t("checkout.title")}
        </h1>

        {cart.length === 0 ? (
          <div className="panel" style={{ textAlign: "center", padding: 48 }}>
            <h2 className="serif" style={{ fontSize: "1.9rem" }}>No items to check out</h2>
            <p style={{ color: "var(--charcoal-soft)", margin: "10px 0 24px" }}>
              Explore our handmade collection to add products to your bag.
            </p>
            <Link to="/shop" className="btn btn-primary">
              Browse Marketplace
            </Link>
          </div>
        ) : (
          <div className="two-col-layout">
            <form className="panel" onSubmit={handleSubmit}>
              <div className="notice-banner" style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <strong>Demo Payment Flow:</strong> No live payment gateway is connected. Your
                  order will be saved to MySQL and product stock updated without charging you.
                </div>
              </div>

              {savedAddresses.length > 0 && (
                <div style={{ marginBottom: 20 }}>
                  <span className="eyebrow" style={{ marginBottom: 8 }}>Use Saved Address</span>
                  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                    {savedAddresses.map((addr) => (
                      <button
                        type="button"
                        key={addr.id}
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            customer_name: addr.full_name,
                            customer_phone: addr.phone,
                            customer_email: addr.email || prev.customer_email,
                            delivery_address: addr.address_line,
                            city: addr.city,
                            state: addr.state,
                            pin_code: addr.pin_code,
                          }))
                        }
                      >
                        {addr.city} — {addr.pin_code}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <div className="field">
                  <label>Full Name</label>
                  <input
                    className="input"
                    required
                    value={form.customer_name}
                    onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
                    placeholder="Ananya Kulkarni"
                  />
                </div>
                <div className="field">
                  <label>Mobile Number (10 digits)</label>
                  <input
                    className="input"
                    required
                    pattern="\d{10}"
                    value={form.customer_phone}
                    onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                    placeholder="9876543210"
                  />
                </div>
              </div>

              <div className="field">
                <label>Email Address</label>
                <input
                  type="email"
                  className="input"
                  required
                  value={form.customer_email}
                  onChange={(e) => setForm({ ...form, customer_email: e.target.value })}
                  placeholder="you@example.com"
                />
              </div>

              <div className="field">
                <label>Street / Flat / Landmark</label>
                <textarea
                  className="textarea"
                  required
                  value={form.delivery_address}
                  onChange={(e) => setForm({ ...form, delivery_address: e.target.value })}
                  placeholder="House / Flat No., Building, Street"
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14 }}>
                <div className="field">
                  <label>City</label>
                  <input
                    className="input"
                    required
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    placeholder="Pune"
                  />
                </div>
                <div className="field">
                  <label>State</label>
                  <input
                    className="input"
                    required
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                    placeholder="Maharashtra"
                  />
                </div>
                <div className="field">
                  <label>PIN Code</label>
                  <input
                    className="input"
                    required
                    pattern="\d{6}"
                    value={form.pin_code}
                    onChange={(e) => setForm({ ...form, pin_code: e.target.value })}
                    placeholder="411001"
                  />
                </div>
              </div>

              {user && (
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.88rem", marginBottom: 18 }}>
                  <input
                    type="checkbox"
                    checked={form.save_address}
                    onChange={(e) => setForm({ ...form, save_address: e.target.checked })}
                  />
                  Save this address to my account
                </label>
              )}

              <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
                {submitting ? "Placing Your Order..." : `Place Order · ₹${total.toLocaleString("en-IN")}`}
              </button>
            </form>

            <aside className="panel">
              <h2 className="serif" style={{ fontSize: "1.7rem", marginBottom: 16 }}>
                Order Summary
              </h2>
              {cart.map((item) => (
                <div className="summary-row" key={item.id}>
                  <span>
                    {item.product_name} × {item.quantity}
                  </span>
                  <strong>₹{(item.price * item.quantity).toLocaleString("en-IN")}</strong>
                </div>
              ))}
              <hr style={{ border: "none", borderTop: "1px solid var(--border)", margin: "12px 0" }} />
              <div className="summary-row">
                <span>Subtotal</span>
                <span>₹{cartSubtotal.toLocaleString("en-IN")}</span>
              </div>
              <div className="summary-row">
                <span>Delivery Charge</span>
                <span>{delivery === 0 ? "Complimentary" : `₹${delivery}`}</span>
              </div>
              <div className="summary-row summary-total">
                <span>Total Amount</span>
                <span>₹{total.toLocaleString("en-IN")}</span>
              </div>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
}
