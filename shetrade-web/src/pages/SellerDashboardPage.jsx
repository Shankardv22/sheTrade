import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart3,
  Calculator,
  Camera,
  Edit3,
  GraduationCap,
  Package,
  Plus,
  ShoppingCart,
  Sparkles,
  Store,
  Trash2,
  TrendingUp,
  Upload,
} from "lucide-react";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";
import { useTranslation } from "react-i18next";
import BackButton from "../components/BackButton";
import BusinessGrowthPanel from "../components/BusinessGrowthPanel";
import PhotoStudioPanel from "../components/PhotoStudioPanel";
import ContentPricingPanel from "../components/ContentPricingPanel";

const ORDER_STATUSES = ["Pending", "Confirmed", "Packed", "Shipped", "Delivered", "Cancelled"];

export default function SellerDashboardPage() {
  const { user, categories, notify } = useStore();
  const { t } = useTranslation();
  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(true);

  const [dashboard, setDashboard] = useState(null);
  const [myProducts, setMyProducts] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [priceAdvice, setPriceAdvice] = useState(null);

  const [productForm, setProductForm] = useState({
    product_name: "",
    category: "Homemade Chocolates",
    price: "",
    stock: "10",
    description: "",
    images: [],
  });

  const [profileForm, setProfileForm] = useState({
    business_name: "",
    tagline: "",
    business_description: "",
    business_address: "",
    phone: "",
    city: "",
    state: "",
    craft_specialty: "",
  });

  const loadData = useCallback(async () => {
    if (!user || !["seller", "admin"].includes(user.role)) return;
    try {
      setLoading(true);
      const [dashRes, prodRes] = await Promise.all([
        api.getSellerDashboard(),
        api.getMyProducts(),
      ]);
      setDashboard(dashRes);
      setMyProducts(prodRes.products || []);
      if (dashRes.profile) {
        setProfileForm({
          business_name: dashRes.profile.business_name || dashRes.profile.brand_name || "",
          tagline: dashRes.profile.tagline || "",
          business_description: dashRes.profile.business_description || dashRes.profile.bio || "",
          business_address: dashRes.profile.business_address || "",
          phone: dashRes.profile.phone || "",
          city: dashRes.profile.city || "",
          state: dashRes.profile.state || "",
          craft_specialty: dashRes.profile.craft_specialty || dashRes.profile.craft_category || "",
        });
      }
    } catch (err) {
      notify(err.message || "Could not load seller studio.", "error");
    } finally {
      setLoading(false);
    }
  }, [user, notify]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) loadData();
    });
    return () => {
      cancelled = true;
    };
  }, [loadData]);

  if (!user || !["seller", "admin"].includes(user.role)) {
    return (
      <div className="section">
        <div className="container" style={{ maxWidth: 580 }}>
          <div className="panel" style={{ textAlign: "center", padding: 48 }}>
            <span className="eyebrow">Women Seller Studio</span>
            <h1 className="serif" style={{ fontSize: "2.2rem", margin: "10px 0" }}>
              Seller account required
            </h1>
            <p style={{ color: "var(--charcoal-soft)", marginBottom: 24 }}>
              Sign in with your seller credentials or register your handmade studio to list
              products and track orders.
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
              <Link to="/login" className="btn btn-primary">
                Seller Sign In
              </Link>
              <Link to="/seller/register" className="btn btn-secondary">
                Register Studio
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const approvalStatus = dashboard?.approval_status || dashboard?.profile?.approval_status;
  if (!loading && user.role === "seller" && approvalStatus && approvalStatus !== "approved") {
    return (
      <div className="section">
        <div className="container" style={{ maxWidth: 680 }}>
          <div className="panel" style={{ padding: 44 }}>
            <span className={`status-tag ${approvalStatus}`}>{approvalStatus.replace("_", " ")}</span>
            <h1 className="serif" style={{ fontSize: "2.3rem", margin: "14px 0 10px" }}>
              Seller Verification Required Before Selling
            </h1>
            <p style={{ color: "var(--charcoal-soft)", marginBottom: 20 }}>
              {approvalStatus === "rejected"
                ? `Your seller application was rejected.${
                    dashboard?.profile?.rejection_reason
                      ? ` Reason: ${dashboard.profile.rejection_reason}`
                      : ""
                  }`
                : approvalStatus === "under_review"
                ? "Your studio application is currently under review by the SheTrade admin team. Product publishing and order tools unlock automatically upon approval."
                : approvalStatus === "suspended"
                ? "Your seller account is currently suspended. Contact SheTrade support for compliance review."
                : "Your seller studio is currently pending verification. Complete Email OTP, Mobile OTP, and application submission to unlock your Seller Studio."}
            </p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link to="/seller/verification" className="btn btn-primary">
                View Verification Progress →
              </Link>
              <Link to="/shop" className="btn btn-secondary">
                Browse Marketplace
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const resetProductForm = () => {
    setEditingId(null);
    setPriceAdvice(null);
    setProductForm({
      product_name: "",
      category: categories[0]?.category_name || "Homemade Chocolates",
      price: "",
      stock: "10",
      description: "",
      images: [],
    });
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const fd = new FormData();
    files.forEach((f) => fd.append("images", f));
    try {
      setUploading(true);
      const res = await api.uploadImages(fd);
      setProductForm((prev) => ({
        ...prev,
        images: [...prev.images, ...(res.urls || [])],
      }));
      notify(`${res.urls?.length || 0} image(s) uploaded.`);
    } catch (err) {
      notify(err.message || "Image upload failed.", "error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleAskPriceAI = async () => {
    try {
      const res = await api.getPriceSuggestion({
        category: productForm.category,
        enteredPrice: productForm.price,
        productName: productForm.product_name,
      });
      setPriceAdvice(res);
    } catch (err) {
      notify(err.message || "Could not analyze price.", "error");
    }
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    try {
      setSavingProduct(true);
      const payload = {
        product_name: productForm.product_name,
        category: productForm.category,
        price: Number(productForm.price),
        stock: parseInt(productForm.stock, 10),
        description: productForm.description,
        images: productForm.images,
      };
      if (editingId) {
        await api.updateProduct(editingId, payload);
        notify("Product updated.");
      } else {
        await api.createProduct(payload);
        notify("Product published to marketplace.");
      }
      resetProductForm();
      await loadData();
      setTab("products");
    } catch (err) {
      notify(err.message || "Could not save product.", "error");
    } finally {
      setSavingProduct(false);
    }
  };

  const handleEditClick = (prod) => {
    setEditingId(prod.id);
    setPriceAdvice(null);
    setProductForm({
      product_name: prod.product_name,
      category: prod.category,
      price: String(prod.price),
      stock: String(prod.stock),
      description: prod.description || "",
      images: prod.images || [],
    });
    setTab("add-product");
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm("Remove this product from your catalog?")) return;
    try {
      await api.deleteProduct(id);
      notify("Product deleted.");
      await loadData();
    } catch (err) {
      notify(err.message || "Delete failed.", "error");
    }
  };

  const handleOrderStatusChange = async (orderId, nextStatus) => {
    try {
      await api.updateSellerOrderStatus(orderId, nextStatus);
      notify(`Order updated to ${nextStatus}.`);
      await loadData();
    } catch (err) {
      notify(err.message || "Status update failed.", "error");
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      await api.updateSellerProfile(profileForm);
      notify("Studio profile saved.");
      await loadData();
    } catch (err) {
      notify(err.message || "Could not update studio profile.", "error");
    }
  };

  const stats = dashboard?.stats || {
    totalProducts: myProducts.length,
    totalOrders: 0,
    totalUnitsSold: 0,
    totalRevenue: 0,
  };
  const insights = dashboard?.insights;

  return (
    <div className="section">
      <div className="container">
        <BackButton fallbackTo="/" />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 16, marginBottom: 32 }}>
          <div>
            <span className="eyebrow">{t("seller.eyebrow")}</span>
            <h1 className="serif" style={{ fontSize: "clamp(2rem, 3.6vw, 3rem)", marginTop: 6 }}>
              {profileForm.business_name || `${user.name} — ${t("seller.title")}`}
            </h1>
          </div>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              resetProductForm();
              setTab("add-product");
            }}
          >
            <Plus size={15} /> Add New Product
          </button>
        </div>

        <div className="dashboard-shell">
          <aside className="dashboard-nav">
            <button
              type="button"
              className={`dashboard-tab ${tab === "overview" ? "active" : ""}`}
              onClick={() => setTab("overview")}
            >
              <BarChart3 size={16} /> Overview & AI Insights
            </button>
            <button
              type="button"
              className={`dashboard-tab ${tab === "products" ? "active" : ""}`}
              onClick={() => setTab("products")}
            >
              <Package size={16} /> My Products ({myProducts.length})
            </button>
            <button
              type="button"
              className={`dashboard-tab ${tab === "add-product" ? "active" : ""}`}
              onClick={() => setTab("add-product")}
            >
              <Plus size={16} /> {editingId ? "Edit Product" : "Add Product"}
            </button>
            <button
              type="button"
              className={`dashboard-tab ${tab === "orders" ? "active" : ""}`}
              onClick={() => setTab("orders")}
            >
              <ShoppingCart size={16} /> Customer Orders ({dashboard?.orders?.length || 0})
            </button>
            <button
              type="button"
              className={`dashboard-tab ${tab === "profile" ? "active" : ""}`}
              onClick={() => setTab("profile")}
            >
              <Store size={16} /> Studio Profile
            </button>
            <button
              type="button"
              className={`dashboard-tab ${tab === "growth" ? "active" : ""}`}
              onClick={() => setTab("growth")}
            >
              <TrendingUp size={16} /> AI Business Growth
            </button>
            <button
              type="button"
              className={`dashboard-tab ${tab === "photo-studio" ? "active" : ""}`}
              onClick={() => setTab("photo-studio")}
            >
              <Camera size={16} /> AI Photo Studio
            </button>
            <button
              type="button"
              className={`dashboard-tab ${tab === "content-pricing" ? "active" : ""}`}
              onClick={() => setTab("content-pricing")}
            >
              <Calculator size={16} /> Description & Pricing AI
            </button>
            <Link to="/mentor" className="dashboard-tab">
              <GraduationCap size={16} /> AI Business Mentor →
            </Link>
          </aside>

          <div>
            {loading ? (
              <div className="panel">Loading seller studio data...</div>
            ) : (
              <>
                {tab === "overview" && (
                  <div style={{ display: "grid", gap: 24 }}>
                    <div className="kpi-grid">
                      <div className="kpi-card">
                        <span>Total Revenue</span>
                        <strong>₹{Number(stats.totalRevenue).toLocaleString("en-IN")}</strong>
                      </div>
                      <div className="kpi-card">
                        <span>Orders Received</span>
                        <strong>{stats.totalOrders}</strong>
                      </div>
                      <div className="kpi-card">
                        <span>Units Sold</span>
                        <strong>{stats.totalUnitsSold}</strong>
                      </div>
                      <div className="kpi-card">
                        <span>Listed Products</span>
                        <strong>{stats.totalProducts}</strong>
                      </div>
                    </div>

                    {/* Best Selling Products */}
                    <div className="panel">
                      <h2 className="serif" style={{ fontSize: "1.75rem", marginBottom: 14 }}>
                        Best-Selling Products
                      </h2>
                      {dashboard?.bestSellers?.length ? (
                        <div className="data-table-wrap">
                          <table className="data-table">
                            <thead>
                              <tr>
                                <th>Product</th>
                                <th>Category</th>
                                <th>Units Sold</th>
                                <th>Revenue</th>
                                <th>Stock Left</th>
                              </tr>
                            </thead>
                            <tbody>
                              {dashboard.bestSellers.map((b) => (
                                <tr key={b.id}>
                                  <td><strong>{b.name}</strong></td>
                                  <td>{b.category}</td>
                                  <td>{b.unitsSold}</td>
                                  <td>₹{b.revenue.toLocaleString("en-IN")}</td>
                                  <td>{b.stock}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p style={{ color: "var(--charcoal-soft)" }}>
                          Sales velocity metrics will populate once customers place orders for your products.
                        </p>
                      )}
                    </div>

                    {/* AI Business Insights */}
                    {insights && (
                      <div className="panel" style={{ background: "var(--beige)" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                          <Sparkles size={18} color="#B77C78" />
                          <span className="eyebrow">AI Studio Insights (Data-Driven Rule Engine)</span>
                        </div>
                        <h2 className="serif" style={{ fontSize: "1.8rem", marginBottom: 16 }}>
                          Growth & Merchandising Recommendations
                        </h2>

                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
                          <div className="panel" style={{ padding: 18 }}>
                            <h4 style={{ margin: "0 0 10px", fontSize: "0.86rem", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                              Marketing Ideas
                            </h4>
                            <ul style={{ margin: 0, paddingLeft: 18, fontSize: "0.9rem", color: "var(--charcoal-soft)", display: "grid", gap: 8 }}>
                              {insights.marketingIdeas.map((idea, i) => (
                                <li key={i}>{idea}</li>
                              ))}
                            </ul>
                          </div>

                          <div className="panel" style={{ padding: 18 }}>
                            <h4 style={{ margin: "0 0 10px", fontSize: "0.86rem", textTransform: "uppercase", letterSpacing: "0.08em" }}>
                              Low Sales & Stock Alerts
                            </h4>
                            {insights.lowStockAlerts.length > 0 && (
                              <p style={{ fontSize: "0.88rem", color: "var(--rose-deep)", marginBottom: 10 }}>
                                Low stock: {insights.lowStockAlerts.map((p) => `${p.name} (${p.stock})`).join(", ")}
                              </p>
                            )}
                            {insights.lowSales.length > 0 ? (
                              <p style={{ fontSize: "0.88rem", color: "var(--charcoal-soft)", margin: 0 }}>
                                Needs visibility ({insights.lowSales.length} items with 0 sales yet):{" "}
                                {insights.lowSales.map((p) => p.name).join(", ")}
                              </p>
                            ) : (
                              <p style={{ fontSize: "0.88rem", color: "#3f4635", margin: 0 }}>
                                All active listings have recorded orders.
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {tab === "products" && (
                  <div className="data-table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Piece</th>
                          <th>Category</th>
                          <th>Price</th>
                          <th>Stock</th>
                          <th>Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {myProducts.map((p) => (
                          <tr key={p.id}>
                            <td>
                              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                <img
                                  src={p.image}
                                  alt={p.product_name}
                                  style={{ width: 48, height: 48, objectFit: "cover", border: "1px solid var(--border)" }}
                                />
                                <div>
                                  <strong>{p.product_name}</strong>
                                  <div style={{ fontSize: "0.76rem", color: "var(--charcoal-soft)" }}>
                                    {p.images?.length || 1} photo(s)
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td>{p.category}</td>
                            <td>₹{Number(p.price).toLocaleString("en-IN")}</td>
                            <td>{p.stock}</td>
                            <td>
                              <div style={{ display: "flex", gap: 8 }}>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => handleEditClick(p)}
                                >
                                  <Edit3 size={13} /> Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => handleDeleteProduct(p.id)}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {tab === "add-product" && (
                  <form className="panel" onSubmit={handleSaveProduct}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                      <h2 className="serif" style={{ fontSize: "1.9rem" }}>
                        {editingId ? "Edit Product Listing" : "Create New Product"}
                      </h2>
                      {editingId && (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={resetProductForm}>
                          Cancel Edit
                        </button>
                      )}
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                      <div className="field">
                        <label>Product Name</label>
                        <input
                          className="input"
                          required
                          value={productForm.product_name}
                          onChange={(e) =>
                            setProductForm({ ...productForm, product_name: e.target.value })
                          }
                          placeholder="e.g., Rose & Almond Dark Chocolate Bark"
                        />
                      </div>

                      <div className="field">
                        <label>Category</label>
                        <select
                          className="select"
                          value={productForm.category}
                          onChange={(e) =>
                            setProductForm({ ...productForm, category: e.target.value })
                          }
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.category_name}>
                              {c.category_name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                      <div className="field">
                        <label>Selling Price (₹)</label>
                        <div style={{ display: "flex", gap: 8 }}>
                          <input
                            type="number"
                            min="1"
                            step="0.01"
                            required
                            className="input"
                            value={productForm.price}
                            onChange={(e) =>
                              setProductForm({ ...productForm, price: e.target.value })
                            }
                            placeholder="450"
                          />
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={handleAskPriceAI}
                            style={{ whiteSpace: "nowrap" }}
                          >
                            <Sparkles size={13} /> AI Price Check
                          </button>
                        </div>
                      </div>

                      <div className="field">
                        <label>Available Stock</label>
                        <input
                          type="number"
                          min="0"
                          required
                          className="input"
                          value={productForm.stock}
                          onChange={(e) =>
                            setProductForm({ ...productForm, stock: e.target.value })
                          }
                        />
                      </div>
                    </div>

                    {priceAdvice && (
                      <div className="notice-banner" style={{ marginBottom: 18 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                          <div>
                            <strong>AI Price Benchmark ({priceAdvice.positioning}):</strong> Recommended{" "}
                            <strong>₹{priceAdvice.recommendedPrice}</strong> (Category range ₹
                            {priceAdvice.benchmark.min}–₹{priceAdvice.benchmark.max}, avg ₹
                            {priceAdvice.benchmark.average})
                          </div>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() =>
                              setProductForm((p) => ({
                                ...p,
                                price: String(priceAdvice.recommendedPrice),
                              }))
                            }
                          >
                            Apply ₹{priceAdvice.recommendedPrice}
                          </button>
                        </div>
                        <p style={{ margin: "6px 0 0", fontSize: "0.84rem" }}>
                          {priceAdvice.explanation}
                        </p>
                      </div>
                    )}

                    <div className="field">
                      <label>Product Description & Craft Details</label>
                      <textarea
                        className="textarea"
                        required
                        value={productForm.description}
                        onChange={(e) =>
                          setProductForm({ ...productForm, description: e.target.value })
                        }
                        placeholder="Describe materials, ingredients, dimensions, and handmade care instructions..."
                      />
                    </div>

                    <div className="field">
                      <label>Upload Multiple Product Photos (JPG / PNG / WebP)</label>
                      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                        <label className="btn btn-secondary btn-sm" style={{ cursor: "pointer" }}>
                          <Upload size={14} /> {uploading ? "Uploading..." : "Select Photos"}
                          <input
                            type="file"
                            multiple
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleImageUpload}
                            style={{ display: "none" }}
                          />
                        </label>
                        <span style={{ fontSize: "0.82rem", color: "var(--charcoal-soft)" }}>
                          Upload 4–5 angles for best buyer conversion.
                        </span>
                      </div>

                      {productForm.images.length > 0 && (
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
                          {productForm.images.map((url, idx) => (
                            <div key={`${url}-${idx}`} style={{ position: "relative" }}>
                              <img
                                src={url}
                                alt={`Upload ${idx + 1}`}
                                style={{
                                  width: 78,
                                  height: 78,
                                  objectFit: "cover",
                                  border: "1px solid var(--border)",
                                }}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setProductForm((prev) => ({
                                    ...prev,
                                    images: prev.images.filter((_, i) => i !== idx),
                                  }))
                                }
                                style={{
                                  position: "absolute",
                                  top: -6,
                                  right: -6,
                                  width: 22,
                                  height: 22,
                                  borderRadius: "50%",
                                  border: "none",
                                  background: "var(--charcoal)",
                                  color: "white",
                                  cursor: "pointer",
                                  fontSize: 12,
                                }}
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <button type="submit" className="btn btn-primary" disabled={savingProduct}>
                      {savingProduct
                        ? "Saving..."
                        : editingId
                        ? "Save Product Updates"
                        : "Publish Product"}
                    </button>
                  </form>
                )}

                {tab === "orders" && (
                  <div style={{ display: "grid", gap: 16 }}>
                    {!dashboard?.orders?.length ? (
                      <div className="panel" style={{ textAlign: "center", padding: 48 }}>
                        <h3 className="serif" style={{ fontSize: "1.7rem" }}>No orders yet</h3>
                        <p style={{ color: "var(--charcoal-soft)" }}>
                          Customer orders for your products will appear here for fulfillment.
                        </p>
                      </div>
                    ) : (
                      dashboard.orders.map((ord) => (
                        <div key={ord.order_id} className="panel">
                          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12, marginBottom: 14 }}>
                            <div>
                              <strong>{ord.order_number}</strong> · {ord.customer_name} ({ord.customer_phone})
                              <div style={{ fontSize: "0.82rem", color: "var(--charcoal-soft)" }}>
                                {ord.delivery_address}, {ord.city}, {ord.state} — {ord.pin_code}
                              </div>
                            </div>
                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                              <strong>₹{ord.seller_subtotal.toLocaleString("en-IN")}</strong>
                              <select
                                className="select"
                                style={{ width: "auto" }}
                                value={ord.order_status}
                                onChange={(e) =>
                                  handleOrderStatusChange(ord.order_id, e.target.value)
                                }
                              >
                                {ORDER_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          {ord.items.map((it) => (
                            <div key={it.order_item_id} style={{ fontSize: "0.88rem", color: "var(--charcoal-soft)" }}>
                              • {it.product_name} × {it.quantity} (₹{it.price})
                            </div>
                          ))}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {tab === "profile" && (
                  <form className="panel" onSubmit={handleSaveProfile}>
                    <h2 className="serif" style={{ fontSize: "1.8rem", marginBottom: 18 }}>
                      Studio Brand Profile
                    </h2>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                      <div className="field">
                        <label>Brand / Studio Name</label>
                        <input
                          className="input"
                          required
                          value={profileForm.business_name}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, business_name: e.target.value })
                          }
                        />
                      </div>
                      <div className="field">
                        <label>Craft Specialty</label>
                        <input
                          className="input"
                          value={profileForm.craft_specialty}
                          onChange={(e) =>
                            setProfileForm({ ...profileForm, craft_specialty: e.target.value })
                          }
                        />
                      </div>
                    </div>
                    <div className="field">
                      <label>Tagline</label>
                      <input
                        className="input"
                        value={profileForm.tagline}
                        onChange={(e) => setProfileForm({ ...profileForm, tagline: e.target.value })}
                      />
                    </div>
                    <div className="field">
                      <label>Studio Bio / Story</label>
                      <textarea
                        className="textarea"
                        value={profileForm.business_description}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, business_description: e.target.value })
                        }
                      />
                    </div>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12 }}>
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
                      <div className="field">
                        <label>Phone</label>
                        <input
                          className="input"
                          value={profileForm.phone}
                          onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="field">
                      <label>Studio Address</label>
                      <input
                        className="input"
                        value={profileForm.business_address}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, business_address: e.target.value })
                        }
                      />
                    </div>
                    <button type="submit" className="btn btn-primary">
                      Save Studio Profile
                    </button>
                  </form>
                )}

                {tab === "growth" && <BusinessGrowthPanel />}

                {tab === "photo-studio" && (
                  <PhotoStudioPanel products={myProducts} onPhotoAttached={loadData} />
                )}

                {tab === "content-pricing" && (
                  <ContentPricingPanel
                    onApplyToNewProduct={(draft) => {
                      setEditingId(null);
                      setProductForm((prev) => ({
                        ...prev,
                        product_name: draft.product_name || prev.product_name,
                        category: draft.category || prev.category,
                        description: draft.description || prev.description,
                        price: draft.price || prev.price,
                      }));
                      setTab("add-product");
                    }}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
