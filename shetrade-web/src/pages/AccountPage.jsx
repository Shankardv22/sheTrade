import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Heart, LogOut, MapPin, Package, Search, User } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";
import ProductCard from "../components/ProductCard";
import BackButton from "../components/BackButton";

export default function AccountPage() {
  const { user, setUser, wishlist, logout, notify } = useStore();
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const tab = searchParams.get("tab") || (user ? "orders" : "wishlist");
  const [orders, setOrders] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [profileForm, setProfileForm] = useState({ name: "", phone: "", city: "", state: "" });
  const [addrForm, setAddrForm] = useState({
    full_name: "",
    phone: "",
    address_line: "",
    city: "",
    state: "",
    pin_code: "",
    is_default: true,
  });

  const [trackCode, setTrackCode] = useState("");
  const [trackedOrder, setTrackedOrder] = useState(null);

  useEffect(() => {
    if (!user) return;
    api
      .getProfile()
      .then((res) => {
        if (res.user) {
          setProfileForm({
            name: res.user.name || "",
            phone: res.user.phone || "",
            city: res.customerProfile?.city || "",
            state: res.customerProfile?.state || "",
          });
        }
      })
      .catch(() => {});

    api
      .getMyOrders()
      .then((res) => setOrders(res.orders || []))
      .catch(() => {});

    api
      .getAddresses()
      .then((res) => setAddresses(res.addresses || []))
      .catch(() => {});
  }, [user]);

  const switchTab = (next) => {
    setSearchParams({ tab: next });
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await api.updateProfile(profileForm);
      const updated = { ...user, name: profileForm.name, phone: profileForm.phone };
      setUser(updated);
      localStorage.setItem("shetrade_user", JSON.stringify(updated));
      notify("Profile updated.");
    } catch (err) {
      notify(err.message || "Update failed.", "error");
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    try {
      await api.createAddress(addrForm);
      const res = await api.getAddresses();
      setAddresses(res.addresses || []);
      setAddrForm({
        full_name: "",
        phone: "",
        address_line: "",
        city: "",
        state: "",
        pin_code: "",
        is_default: false,
      });
      notify("Delivery address saved.");
    } catch (err) {
      notify(err.message || "Could not save address.", "error");
    }
  };

  const handleDeleteAddress = async (id) => {
    try {
      await api.deleteAddress(id);
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      notify("Address removed.");
    } catch (err) {
      notify(err.message || "Failed to remove address.", "error");
    }
  };

  const handleTrackLookup = async (e) => {
    e.preventDefault();
    if (!trackCode.trim()) return;
    try {
      const res = await api.trackOrder(trackCode.trim());
      setTrackedOrder(res.order);
    } catch (err) {
      setTrackedOrder(null);
      notify(err.message || "Order reference not found.", "error");
    }
  };

  if (!user && tab !== "wishlist") {
    return (
      <div className="section">
        <div className="container" style={{ maxWidth: 560 }}>
          <div className="panel" style={{ textAlign: "center", padding: 48 }}>
            <span className="eyebrow">Customer Account</span>
            <h1 className="serif" style={{ fontSize: "2.2rem", margin: "10px 0" }}>
              Sign in to view your orders & profile
            </h1>
            <p style={{ color: "var(--charcoal-soft)", marginBottom: 24 }}>
              Track deliveries, manage saved addresses, and sync your wishlist across devices.
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
              <Link to="/login" className="btn btn-primary">
                Sign In
              </Link>
              <Link to="/register" className="btn btn-secondary">
                Create Account
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="section">
      <div className="container">
        <BackButton fallbackTo="/" />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16, marginBottom: 32 }}>
          <div>
            <span className="eyebrow">{user ? t("account.eyebrow") : t("nav.wishlist")}</span>
            <h1 className="serif" style={{ fontSize: "clamp(2rem, 3.6vw, 3rem)", marginTop: 6 }}>
              {user ? `${t("account.title")} — ${user.name}` : t("account.wishlistTab")}
            </h1>
          </div>
          {user && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                logout();
                navigate("/");
              }}
            >
              <LogOut size={14} /> Sign Out
            </button>
          )}
        </div>

        <div className="dashboard-shell">
          <aside className="dashboard-nav">
            {user && (
              <>
                <button
                  type="button"
                  className={`dashboard-tab ${tab === "orders" ? "active" : ""}`}
                  onClick={() => switchTab("orders")}
                >
                  <Package size={16} /> Order History & Tracking
                </button>
                <button
                  type="button"
                  className={`dashboard-tab ${tab === "profile" ? "active" : ""}`}
                  onClick={() => switchTab("profile")}
                >
                  <User size={16} /> Profile Details
                </button>
                <button
                  type="button"
                  className={`dashboard-tab ${tab === "addresses" ? "active" : ""}`}
                  onClick={() => switchTab("addresses")}
                >
                  <MapPin size={16} /> Saved Addresses
                </button>
              </>
            )}
            <button
              type="button"
              className={`dashboard-tab ${tab === "wishlist" ? "active" : ""}`}
              onClick={() => switchTab("wishlist")}
            >
              <Heart size={16} /> Wishlist ({wishlist.length})
            </button>
          </aside>

          <div>
            {tab === "orders" && user && (
              <div style={{ display: "grid", gap: 24 }}>
                <div className="panel">
                  <h2 className="serif" style={{ fontSize: "1.6rem", marginBottom: 12 }}>
                    Track Order by Reference
                  </h2>
                  <form onSubmit={handleTrackLookup} style={{ display: "flex", gap: 10 }}>
                    <input
                      className="input"
                      value={trackCode}
                      onChange={(e) => setTrackCode(e.target.value)}
                      placeholder="e.g., ST-2026-123456"
                    />
                    <button type="submit" className="btn btn-primary btn-sm">
                      <Search size={14} /> Track
                    </button>
                  </form>
                  {trackedOrder && (
                    <div style={{ marginTop: 16, paddingTop: 16, borderTop: "1px solid var(--border)" }}>
                      <strong>{trackedOrder.order_number}</strong> · Status:{" "}
                      <span className={`status-tag ${trackedOrder.status.toLowerCase()}`}>
                        {trackedOrder.status}
                      </span>{" "}
                      · Total: ₹{Number(trackedOrder.total_amount).toLocaleString("en-IN")}
                    </div>
                  )}
                </div>

                {orders.length === 0 ? (
                  <div className="panel" style={{ textAlign: "center", padding: 48 }}>
                    <h3 className="serif" style={{ fontSize: "1.7rem" }}>No orders placed yet</h3>
                    <p style={{ color: "var(--charcoal-soft)", margin: "8px 0 20px" }}>
                      Your handmade orders and delivery tracking updates will appear here.
                    </p>
                    <Link to="/shop" className="btn btn-primary">
                      Explore Marketplace
                    </Link>
                  </div>
                ) : (
                  orders.map((order) => (
                    <div key={order.id} className="panel">
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          flexWrap: "wrap",
                          gap: 12,
                          paddingBottom: 14,
                          borderBottom: "1px solid var(--border)",
                        }}
                      >
                        <div>
                          <strong>{order.order_number || `Order #${order.id}`}</strong>
                          <div style={{ fontSize: "0.82rem", color: "var(--charcoal-soft)" }}>
                            {new Date(order.created_at).toLocaleDateString("en-IN", {
                              dateStyle: "medium",
                            })}{" "}
                            · {order.payment_status}
                          </div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <span className={`status-tag ${order.status.toLowerCase()}`}>
                            {order.status}
                          </span>
                          <div style={{ fontWeight: 600, marginTop: 4 }}>
                            ₹{Number(order.total_amount).toLocaleString("en-IN")}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
                        {order.items.map((item) => (
                          <div
                            key={item.id}
                            style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem" }}
                          >
                            <span>
                              {item.product_name} × {item.quantity}
                            </span>
                            <span>₹{(item.price * item.quantity).toLocaleString("en-IN")}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {tab === "profile" && user && (
              <form className="panel" onSubmit={handleSaveProfile}>
                <h2 className="serif" style={{ fontSize: "1.8rem", marginBottom: 18 }}>
                  Profile Information
                </h2>
                <div className="field">
                  <label>Full Name</label>
                  <input
                    className="input"
                    required
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Email</label>
                  <input className="input" disabled value={user.email} />
                </div>
                <div className="field">
                  <label>Phone Number</label>
                  <input
                    className="input"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                  <div className="field">
                    <label>City</label>
                    <input
                      className="input"
                      value={profileForm.city}
                      onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>State</label>
                    <input
                      className="input"
                      value={profileForm.state}
                      onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })}
                    />
                  </div>
                </div>
                <button type="submit" className="btn btn-primary">
                  Save Profile Changes
                </button>
              </form>
            )}

            {tab === "addresses" && user && (
              <div style={{ display: "grid", gap: 24 }}>
                <div className="panel">
                  <h2 className="serif" style={{ fontSize: "1.7rem", marginBottom: 16 }}>
                    Saved Addresses
                  </h2>
                  {addresses.length === 0 ? (
                    <p style={{ color: "var(--charcoal-soft)" }}>No saved addresses yet.</p>
                  ) : (
                    <div style={{ display: "grid", gap: 12 }}>
                      {addresses.map((addr) => (
                        <div
                          key={addr.id}
                          style={{
                            padding: 16,
                            border: "1px solid var(--border)",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "flex-start",
                          }}
                        >
                          <div>
                            <strong>{addr.full_name}</strong> · {addr.phone}
                            <p style={{ margin: "4px 0 0", fontSize: "0.88rem", color: "var(--charcoal-soft)" }}>
                              {addr.address_line}, {addr.city}, {addr.state} — {addr.pin_code}
                            </p>
                          </div>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleDeleteAddress(addr.id)}
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <form className="panel" onSubmit={handleAddAddress}>
                  <h3 className="serif" style={{ fontSize: "1.5rem", marginBottom: 14 }}>
                    Add New Delivery Address
                  </h3>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                    <div className="field">
                      <label>Recipient Name</label>
                      <input
                        className="input"
                        required
                        value={addrForm.full_name}
                        onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>Mobile (10 digits)</label>
                      <input
                        className="input"
                        required
                        pattern="\d{10}"
                        value={addrForm.phone}
                        onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label>Street Address</label>
                    <input
                      className="input"
                      required
                      value={addrForm.address_line}
                      onChange={(e) => setAddrForm({ ...addrForm, address_line: e.target.value })}
                    />
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
                    <div className="field">
                      <label>City</label>
                      <input
                        className="input"
                        required
                        value={addrForm.city}
                        onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>State</label>
                      <input
                        className="input"
                        required
                        value={addrForm.state}
                        onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>PIN Code</label>
                      <input
                        className="input"
                        required
                        pattern="\d{6}"
                        value={addrForm.pin_code}
                        onChange={(e) => setAddrForm({ ...addrForm, pin_code: e.target.value })}
                      />
                    </div>
                  </div>
                  <button type="submit" className="btn btn-primary">
                    Save Address
                  </button>
                </form>
              </div>
            )}

            {tab === "wishlist" && (
              <div>
                {wishlist.length === 0 ? (
                  <div className="panel" style={{ textAlign: "center", padding: 48 }}>
                    <h3 className="serif" style={{ fontSize: "1.8rem" }}>Your wishlist is empty</h3>
                    <p style={{ color: "var(--charcoal-soft)", margin: "8px 0 20px" }}>
                      Tap the heart on any handcrafted item to save it for later.
                    </p>
                    <Link to="/shop" className="btn btn-primary">
                      Discover Products
                    </Link>
                  </div>
                ) : (
                  <div className="product-grid">
                    {wishlist.map((p) => (
                      <ProductCard key={p.id} product={p} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
