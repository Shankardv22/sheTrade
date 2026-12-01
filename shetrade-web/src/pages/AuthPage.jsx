import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";
import BackButton from "../components/BackButton";

export default function AuthPage({ mode = "login", defaultRole = null }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { loginSuccess, categories, notify } = useStore();

  const initialRole =
    defaultRole || (searchParams.get("role") === "seller" ? "seller" : "buyer");
  const [activeMode, setActiveMode] = useState(mode);
  const [role, setRole] = useState(initialRole);
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    business_name: "",
    business_address: "",
    business_description: "",
    product_category: categories[0]?.category_name || "Homemade Chocolates",
    business_experience: "",
    city: "",
    state: "",
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      if (activeMode === "login") {
        const res = await api.login({
          email: form.email,
          password: form.password,
        });
        await loginSuccess(res);
        if (res.user.role === "admin") {
          navigate("/admin");
        } else if (res.user.role === "seller") {
          const status = res.user.sellerInfo?.approval_status || "pending";
          navigate(status === "approved" ? "/seller" : "/seller/verification");
        } else {
          navigate("/account");
        }
      } else {
        const res = await api.register({
          ...form,
          craft_specialty: form.product_category,
          role,
        });
        await loginSuccess(res);
        if (role === "seller") {
          notify("Seller application created! Complete verification steps to submit for review.");
          navigate("/seller/verification");
        } else {
          notify("Customer account created! Welcome to SheTrade.");
          navigate("/shop");
        }
      }
    } catch (err) {
      notify(err.message || "Authentication failed.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="section">
      <div className="container" style={{ maxWidth: 1020 }}>
        <BackButton fallbackTo="/" />
        <div
          className="panel"
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
            padding: 0,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              background: "var(--beige)",
              padding: 40,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div>
              <span className="eyebrow">SheTrade</span>
              <h1 className="serif" style={{ fontSize: "2.5rem", margin: "12px 0 14px" }}>
                {activeMode === "login"
                  ? t("auth.signInTitle")
                  : role === "seller"
                  ? t("auth.sellerRole")
                  : t("auth.customerRole")}
              </h1>
              <p style={{ color: "var(--charcoal-soft)", fontSize: "0.94rem" }}>
                {activeMode === "register" && role === "seller"
                  ? "New women-led studios begin in Pending status. Verify your email and mobile number, confirm your studio profile, and submit for admin review before listing products."
                  : "Anyone can register as a customer regardless of gender and start shopping immediately. Approved women entrepreneurs can manage studios, inventory, and orders."}
              </p>

              {activeMode === "register" && role === "seller" && (
                <div
                  style={{
                    marginTop: 22,
                    padding: 16,
                    background: "rgba(255,255,255,0.7)",
                    border: "1px solid var(--border)",
                    fontSize: "0.84rem",
                    color: "var(--charcoal-soft)",
                  }}
                >
                  <strong style={{ display: "block", color: "var(--charcoal)", marginBottom: 6 }}>
                    Privacy & Verification Commitment
                  </strong>
                  No Aadhaar or government ID documents are required. Verification focuses on
                  contact OTPs, authentic studio details, and fraud-prevention checks.
                </div>
              )}
            </div>

            <div
              style={{
                marginTop: 28,
                paddingTop: 20,
                borderTop: "1px solid var(--border)",
                fontSize: "0.82rem",
                color: "var(--charcoal-soft)",
              }}
            >
              <strong style={{ display: "block", color: "var(--charcoal)", marginBottom: 6 }}>
                Quick Portal Access
              </strong>
              <div>
                Approved Seller demo: <code>kavya@shetrade.in</code> / <code>Seller@123</code>
              </div>
              <div>
                Admin Portal demo: <code>admin@shetrade.in</code> / <code>Admin@123</code>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} style={{ padding: 40 }}>
            <div
              style={{
                display: "flex",
                gap: 18,
                marginBottom: 24,
                borderBottom: "1px solid var(--border)",
                paddingBottom: 12,
              }}
            >
              <button
                type="button"
                onClick={() => setActiveMode("login")}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  cursor: "pointer",
                  fontWeight: activeMode === "login" ? 600 : 400,
                  color: activeMode === "login" ? "var(--charcoal)" : "var(--charcoal-soft)",
                  borderBottom: activeMode === "login" ? "2px solid var(--charcoal)" : "none",
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setActiveMode("register")}
                style={{
                  background: "none",
                  border: "none",
                  padding: 0,
                  cursor: "pointer",
                  fontWeight: activeMode === "register" ? 600 : 400,
                  color: activeMode === "register" ? "var(--charcoal)" : "var(--charcoal-soft)",
                  borderBottom: activeMode === "register" ? "2px solid var(--charcoal)" : "none",
                }}
              >
                Create Account
              </button>
            </div>

            {activeMode === "register" && (
              <>
                <div className="field">
                  <label>Registration Type</label>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${role === "buyer" ? "btn-primary" : "btn-secondary"}`}
                      onClick={() => setRole("buyer")}
                    >
                      Customer (Everyone)
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${role === "seller" ? "btn-primary" : "btn-secondary"}`}
                      onClick={() => setRole("seller")}
                    >
                      Seller (Women Entrepreneurs)
                    </button>
                  </div>
                </div>

                <div className="field">
                  <label>Full Name</label>
                  <input
                    className="input"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="Your full name"
                  />
                </div>
              </>
            )}

            <div className="field">
              <label>Email Address</label>
              <input
                type="email"
                className="input"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
              />
            </div>

            {activeMode === "register" && (
              <div className="field">
                <label>Mobile Number (10 digits)</label>
                <input
                  className="input"
                  required
                  type="tel"
                  pattern="\d{10}"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="9876543210"
                />
              </div>
            )}

            <div className="field">
              <label>Password {activeMode === "register" && "(min 8 characters)"}</label>
              <input
                type="password"
                className="input"
                required
                minLength={activeMode === "register" ? 8 : 1}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
              />
            </div>

            {activeMode === "register" && role === "seller" && (
              <>
                <div className="field">
                  <label>Business / Studio Name</label>
                  <input
                    className="input"
                    required
                    value={form.business_name}
                    onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                    placeholder="e.g., Tara Artisan Kitchen"
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div className="field">
                    <label>Primary Product Category</label>
                    <select
                      className="select"
                      required
                      value={form.product_category}
                      onChange={(e) => setForm({ ...form, product_category: e.target.value })}
                    >
                      {categories.length > 0 ? (
                        categories.map((c) => (
                          <option key={c.id} value={c.category_name}>
                            {c.category_name}
                          </option>
                        ))
                      ) : (
                        <>
                          <option value="Homemade Chocolates">Homemade Chocolates</option>
                          <option value="Homemade Sweets">Homemade Sweets</option>
                          <option value="Pickles & Snacks">Pickles & Snacks</option>
                          <option value="Handmade Soaps">Handmade Soaps</option>
                          <option value="Skincare Products">Skincare Products</option>
                          <option value="Handmade Handbags">Handmade Handbags</option>
                          <option value="Traditional Bags">Traditional Bags</option>
                          <option value="Jewellery">Jewellery</option>
                          <option value="Handmade Crafts">Handmade Crafts</option>
                          <option value="Home Decor">Home Decor</option>
                        </>
                      )}
                    </select>
                  </div>

                  <div className="field">
                    <label>Business Experience (Optional)</label>
                    <input
                      className="input"
                      value={form.business_experience}
                      onChange={(e) => setForm({ ...form, business_experience: e.target.value })}
                      placeholder="e.g., 3 years home kitchen"
                    />
                  </div>
                </div>

                <div className="field">
                  <label>Business Address</label>
                  <input
                    className="input"
                    required
                    value={form.business_address}
                    onChange={(e) => setForm({ ...form, business_address: e.target.value })}
                    placeholder="Studio / kitchen street address, city, state"
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                  <div className="field">
                    <label>City</label>
                    <input
                      className="input"
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      placeholder="Pune"
                    />
                  </div>
                  <div className="field">
                    <label>State</label>
                    <input
                      className="input"
                      value={form.state}
                      onChange={(e) => setForm({ ...form, state: e.target.value })}
                      placeholder="Maharashtra"
                    />
                  </div>
                </div>

                <div className="field">
                  <label>Business Description</label>
                  <textarea
                    className="textarea"
                    required
                    value={form.business_description}
                    onChange={(e) => setForm({ ...form, business_description: e.target.value })}
                    placeholder="Describe your handmade products, ingredients, craft techniques, and story..."
                  />
                </div>
              </>
            )}

            <button type="submit" className="btn btn-primary btn-full" disabled={loading}>
              {loading
                ? "Please wait..."
                : activeMode === "login"
                ? "Sign In"
                : role === "seller"
                ? "Register Seller Studio (Pending Review)"
                : "Create Customer Account"}
            </button>

            <p
              style={{
                textAlign: "center",
                fontSize: "0.84rem",
                color: "var(--charcoal-soft)",
                marginTop: 16,
              }}
            >
              {activeMode === "login" ? (
                <>
                  New to SheTrade?{" "}
                  <Link
                    to="/register"
                    style={{ textDecoration: "underline", color: "var(--charcoal)" }}
                  >
                    Create an account
                  </Link>
                </>
              ) : (
                <>
                  Already registered?{" "}
                  <Link
                    to="/login"
                    style={{ textDecoration: "underline", color: "var(--charcoal)" }}
                  >
                    Sign in
                  </Link>
                </>
              )}
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
