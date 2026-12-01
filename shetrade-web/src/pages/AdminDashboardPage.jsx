import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart3,
  FolderTree,
  Package,
  ShoppingCart,
  Store,
  Trash2,
  Users,
} from "lucide-react";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";
import { useTranslation } from "react-i18next";
import BackButton from "../components/BackButton";

const ORDER_STATUSES = ["Pending", "Confirmed", "Packed", "Shipped", "Delivered", "Cancelled"];

export default function AdminDashboardPage() {
  const { user, setCategories, notify } = useStore();
  const { t } = useTranslation();
  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(true);

  const [overviewData, setOverviewData] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [sellers, setSellers] = useState([]);
  const [verifications, setVerifications] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [riskFilter, setRiskFilter] = useState("all");
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cats, setCats] = useState([]);
  const [newCategory, setNewCategory] = useState({ category_name: "", description: "" });

  const loadAll = useCallback(async () => {
    if (!user || user.role !== "admin") return;
    try {
      setLoading(true);
      const [ov, cu, se, ve, pr, or, ca] = await Promise.all([
        api.getAdminOverview(),
        api.getAdminCustomers(),
        api.getAdminSellers(),
        api.getAdminVerifications(),
        api.getAdminProducts(),
        api.getAdminOrders(),
        api.getCategories(),
      ]);
      setOverviewData(ov);
      setCustomers(cu.customers || []);
      setSellers(se.sellers || []);
      setVerifications(ve.applications || []);
      setProducts(pr.products || []);
      setOrders(or.orders || []);
      setCats(ca.categories || []);
      setCategories(ca.categories || []);
    } catch (err) {
      notify(err.message || "Could not load admin portal.", "error");
    } finally {
      setLoading(false);
    }
  }, [user, notify, setCategories]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) loadAll();
    });
    return () => {
      cancelled = true;
    };
  }, [loadAll]);

  if (!user || user.role !== "admin") {
    return (
      <div className="section">
        <div className="container" style={{ maxWidth: 580 }}>
          <div className="panel" style={{ textAlign: "center", padding: 48 }}>
            <span className="eyebrow">Restricted Portal</span>
            <h1 className="serif" style={{ fontSize: "2.2rem", margin: "10px 0" }}>
              Administrator access required
            </h1>
            <p style={{ color: "var(--charcoal-soft)", marginBottom: 24 }}>
              Sign in with an administrator account to manage sellers, customers, categories,
              products, and marketplace sales reports.
            </p>
            <Link to="/login" className="btn btn-primary">
              Admin Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleSellerApproval = async (sellerId, status) => {
    try {
      await api.adminVerificationDecision(sellerId, {
        decision: status === "approved" ? "approve" : "suspend",
        reason: status === "suspended" ? "Suspended by admin from seller queue." : "",
      });
      notify(`Seller marked ${status}.`);
      await loadAll();
    } catch (err) {
      notify(err.message || "Action failed.", "error");
    }
  };

  const handleUserStatus = async (userId, status) => {
    try {
      await api.updateAdminUserStatus(userId, status);
      notify(`User account ${status}.`);
      await loadAll();
    } catch (err) {
      notify(err.message || "Action failed.", "error");
    }
  };

  const handleDeleteProduct = async (id) => {
    if (!window.confirm("Delete this product?")) return;
    try {
      await api.deleteProduct(id);
      notify("Product deleted.");
      await loadAll();
    } catch (err) {
      notify(err.message || "Could not delete product.", "error");
    }
  };

  const handleOrderStatus = async (orderId, status) => {
    try {
      await api.updateAdminOrderStatus(orderId, status);
      notify(`Order updated to ${status}.`);
      await loadAll();
    } catch (err) {
      notify(err.message || "Order update failed.", "error");
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    if (!newCategory.category_name.trim()) return;
    try {
      await api.createCategory(newCategory);
      setNewCategory({ category_name: "", description: "" });
      notify("Category created.");
      await loadAll();
    } catch (err) {
      notify(err.message || "Could not create category.", "error");
    }
  };

  const handleDeleteCategory = async (id) => {
    if (!window.confirm("Delete this category?")) return;
    try {
      await api.deleteCategory(id);
      notify("Category deleted.");
      await loadAll();
    } catch (err) {
      notify(err.message || "Could not delete category.", "error");
    }
  };

  const ov = overviewData?.overview || {
    totalCustomers: 0,
    totalSellers: 0,
    totalProducts: 0,
    totalOrders: 0,
    totalSales: 0,
  };

  const maxCatRevenue = Math.max(
    1,
    ...(overviewData?.salesByCategory || []).map((c) => Number(c.revenue || 0))
  );

  return (
    <div className="section">
      <div className="container">
        <BackButton fallbackTo="/" />
        <div style={{ marginBottom: 32 }}>
          <span className="eyebrow">{t("admin.eyebrow")}</span>
          <h1 className="serif" style={{ fontSize: "clamp(2rem, 3.6vw, 3rem)", marginTop: 6 }}>
            {t("admin.title")}
          </h1>
        </div>

        <div className="dashboard-shell">
          <aside className="dashboard-nav">
            <button
              type="button"
              className={`dashboard-tab ${tab === "overview" ? "active" : ""}`}
              onClick={() => setTab("overview")}
            >
              <BarChart3 size={16} /> Overview & Sales
            </button>
            <button
              type="button"
              className={`dashboard-tab ${tab === "sellers" ? "active" : ""}`}
              onClick={() => setTab("sellers")}
            >
              <Store size={16} /> Sellers ({sellers.length})
            </button>
            <button
              type="button"
              className={`dashboard-tab ${tab === "customers" ? "active" : ""}`}
              onClick={() => setTab("customers")}
            >
              <Users size={16} /> Customers ({customers.length})
            </button>
            <button
              type="button"
              className={`dashboard-tab ${tab === "products" ? "active" : ""}`}
              onClick={() => setTab("products")}
            >
              <Package size={16} /> Products ({products.length})
            </button>
            <button
              type="button"
              className={`dashboard-tab ${tab === "categories" ? "active" : ""}`}
              onClick={() => setTab("categories")}
            >
              <FolderTree size={16} /> Categories ({cats.length})
            </button>
            <button
              type="button"
              className={`dashboard-tab ${tab === "orders" ? "active" : ""}`}
              onClick={() => setTab("orders")}
            >
              <ShoppingCart size={16} /> Orders ({orders.length})
            </button>
          </aside>

          <div>
            {loading ? (
              <div className="panel">Loading marketplace metrics...</div>
            ) : (
              <>
                {tab === "overview" && (
                  <div style={{ display: "grid", gap: 24 }}>
                    <div className="kpi-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
                      <div className="kpi-card">
                        <span>Total Sales</span>
                        <strong>₹{Number(ov.totalSales).toLocaleString("en-IN")}</strong>
                      </div>
                      <div className="kpi-card">
                        <span>Total Orders</span>
                        <strong>{ov.totalOrders}</strong>
                      </div>
                      <div className="kpi-card">
                        <span>Total Customers</span>
                        <strong>{ov.totalCustomers}</strong>
                      </div>
                      <div className="kpi-card">
                        <span>Total Sellers</span>
                        <strong>{ov.totalSellers}</strong>
                      </div>
                      <div className="kpi-card">
                        <span>Total Products</span>
                        <strong>{ov.totalProducts}</strong>
                      </div>
                    </div>

                    <div className="panel">
                      <h2 className="serif" style={{ fontSize: "1.75rem", marginBottom: 18 }}>
                        Sales Report by Category
                      </h2>
                      <div style={{ display: "grid", gap: 14 }}>
                        {(overviewData?.salesByCategory || []).map((row) => (
                          <div key={row.category}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.88rem", marginBottom: 5 }}>
                              <strong>{row.category}</strong>
                              <span>
                                {row.units_sold} units · ₹{Number(row.revenue).toLocaleString("en-IN")}
                              </span>
                            </div>
                            <div style={{ height: 8, background: "var(--beige)" }}>
                              <div
                                style={{
                                  height: "100%",
                                  width: `${Math.max(4, (Number(row.revenue) / maxCatRevenue) * 100)}%`,
                                  background: "var(--rose)",
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {tab === "sellers" && (
                  <div style={{ display: "grid", gap: 20 }}>
                    <div className="panel" style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 14, alignItems: "center", padding: 18 }}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {["all", "under_review", "pending", "approved", "rejected", "suspended"].map((st) => (
                          <button
                            key={st}
                            type="button"
                            className={`btn btn-sm ${statusFilter === st ? "btn-primary" : "btn-secondary"}`}
                            onClick={() => setStatusFilter(st)}
                          >
                            {st === "all" ? "All Applications" : st.replace("_", " ")}
                          </button>
                        ))}
                      </div>

                      <select
                        className="select"
                        style={{ width: "auto", minWidth: 160 }}
                        value={riskFilter}
                        onChange={(e) => setRiskFilter(e.target.value)}
                      >
                        <option value="all">All Risk Levels</option>
                        <option value="high">High Risk</option>
                        <option value="medium">Medium Risk</option>
                        <option value="low">Low Risk</option>
                      </select>
                    </div>

                    <div className="data-table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Studio / Applicant</th>
                            <th>OTPs & Liveness</th>
                            <th>Fraud Risk</th>
                            <th>Status</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {verifications
                            .filter((v) => statusFilter === "all" || v.approval_status === statusFilter)
                            .filter((v) => riskFilter === "all" || v.risk_level === riskFilter)
                            .map((v) => (
                              <tr key={v.seller_id}>
                                <td>
                                  <strong>{v.business_name || v.name}</strong>
                                  <div style={{ fontSize: "0.78rem", color: "var(--charcoal-soft)" }}>
                                    {v.name} · {v.email} · {v.user_phone || "No mobile"}
                                  </div>
                                  <div style={{ fontSize: "0.74rem", color: "var(--sage)" }}>
                                    {v.craft_specialty || "Handmade"}
                                  </div>
                                </td>
                                <td style={{ fontSize: "0.78rem" }}>
                                  <div>Email: {v.email_verified ? "Verified" : "Pending"}</div>
                                  <div>Mobile: {v.mobile_verified ? "Verified" : "Pending"}</div>
                                  <div>Liveness: {String(v.liveness_status || "not_configured").replace(/_/g, " ")}</div>
                                </td>
                                <td>
                                  <span className={`status-tag ${v.risk_level}`}>
                                    {v.risk_level} ({v.risk_score})
                                  </span>
                                  {v.risk_signals?.[0] && (
                                    <div style={{ fontSize: "0.74rem", color: "var(--charcoal-soft)", marginTop: 4, maxWidth: 220 }}>
                                      {v.risk_signals[0].message}
                                    </div>
                                  )}
                                </td>
                                <td>
                                  <span className={`status-tag ${v.approval_status}`}>
                                    {v.approval_status.replace("_", " ")}
                                  </span>
                                </td>
                                <td>
                                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                                    <Link
                                      to={`/admin/verifications/${v.seller_id}`}
                                      className="btn btn-primary btn-sm"
                                    >
                                      Review
                                    </Link>
                                    {v.approval_status !== "approved" && (
                                      <button
                                        type="button"
                                        className="btn btn-secondary btn-sm"
                                        onClick={() => handleSellerApproval(v.seller_id, "approved")}
                                      >
                                        Approve
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {tab === "customers" && (
                  <div className="data-table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th>Email</th>
                          <th>Orders</th>
                          <th>Spent</th>
                          <th>Status</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {customers.map((c) => (
                          <tr key={c.id}>
                            <td><strong>{c.name}</strong></td>
                            <td>{c.email}</td>
                            <td>{c.order_count}</td>
                            <td>₹{Number(c.total_spent).toLocaleString("en-IN")}</td>
                            <td>
                              <span className={`status-tag ${c.status}`}>{c.status}</span>
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() =>
                                  handleUserStatus(
                                    c.id,
                                    c.status === "active" ? "suspended" : "active"
                                  )
                                }
                              >
                                {c.status === "active" ? "Suspend" : "Activate"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {tab === "products" && (
                  <div className="data-table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>Seller</th>
                          <th>Category</th>
                          <th>Price</th>
                          <th>Stock</th>
                          <th>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {products.map((p) => (
                          <tr key={p.id}>
                            <td><strong>{p.product_name}</strong></td>
                            <td>{p.business_name || p.seller_name}</td>
                            <td>{p.category}</td>
                            <td>₹{Number(p.price).toLocaleString("en-IN")}</td>
                            <td>{p.stock}</td>
                            <td>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleDeleteProduct(p.id)}
                              >
                                <Trash2 size={13} /> Remove
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {tab === "categories" && (
                  <div style={{ display: "grid", gap: 24 }}>
                    <form className="panel" onSubmit={handleCreateCategory}>
                      <h2 className="serif" style={{ fontSize: "1.65rem", marginBottom: 14 }}>
                        Add Category
                      </h2>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1.5fr auto", gap: 12, alignItems: "end" }}>
                        <div className="field" style={{ margin: 0 }}>
                          <label>Category Name</label>
                          <input
                            className="input"
                            required
                            value={newCategory.category_name}
                            onChange={(e) =>
                              setNewCategory({ ...newCategory, category_name: e.target.value })
                            }
                          />
                        </div>
                        <div className="field" style={{ margin: 0 }}>
                          <label>Description</label>
                          <input
                            className="input"
                            value={newCategory.description}
                            onChange={(e) =>
                              setNewCategory({ ...newCategory, description: e.target.value })
                            }
                          />
                        </div>
                        <button type="submit" className="btn btn-primary btn-sm">
                          Add
                        </button>
                      </div>
                    </form>

                    <div className="data-table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Category</th>
                            <th>Products</th>
                            <th>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {cats.map((c) => (
                            <tr key={c.id}>
                              <td>
                                <strong>{c.category_name}</strong>
                                <div style={{ fontSize: "0.78rem", color: "var(--charcoal-soft)" }}>
                                  {c.description}
                                </div>
                              </td>
                              <td>{c.product_count}</td>
                              <td>
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  onClick={() => handleDeleteCategory(c.id)}
                                >
                                  <Trash2 size={13} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {tab === "orders" && (
                  <div className="data-table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Reference</th>
                          <th>Customer</th>
                          <th>Amount</th>
                          <th>Status</th>
                          <th>Update</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orders.map((o) => (
                          <tr key={o.id}>
                            <td>
                              <strong>{o.order_number || `#${o.id}`}</strong>
                            </td>
                            <td>
                              {o.customer_name || o.account_name}
                              <div style={{ fontSize: "0.78rem", color: "var(--charcoal-soft)" }}>
                                {o.city}, {o.state}
                              </div>
                            </td>
                            <td>₹{Number(o.total_amount).toLocaleString("en-IN")}</td>
                            <td>
                              <span className={`status-tag ${o.status.toLowerCase()}`}>{o.status}</span>
                            </td>
                            <td>
                              <select
                                className="select"
                                style={{ width: "auto" }}
                                value={o.status}
                                onChange={(e) => handleOrderStatus(o.id, e.target.value)}
                              >
                                {ORDER_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {st}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
