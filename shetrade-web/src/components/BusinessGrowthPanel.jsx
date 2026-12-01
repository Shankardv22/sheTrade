import { useCallback, useEffect, useState } from "react";
import { Plus, Sparkles, Target, Trash2, TrendingUp } from "lucide-react";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";

const GOAL_TEMPLATES = [
  { type: "monthly_revenue", title: "Earn ₹5,000 per month", target: 5000 },
  { type: "order_count", title: "Get 50 orders", target: 50 },
  { type: "product_count", title: "Launch 5 new products", target: 5 },
  { type: "monthly_revenue", title: "Increase monthly sales by 20%", target: 6000 },
];

export default function BusinessGrowthPanel() {
  const { notify } = useStore();
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState(null);
  const [goalForm, setGoalForm] = useState({
    goal_type: "monthly_revenue",
    title: "Earn ₹5,000 per month",
    target_value: "5000",
    target_date: "",
  });
  const [savingGoal, setSavingGoal] = useState(false);

  const loadGrowth = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.getGrowthDashboard();
      setReport(res);
    } catch (err) {
      notify(err.message || "Could not load business growth analytics.", "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) loadGrowth();
    });
    return () => {
      cancelled = true;
    };
  }, [loadGrowth]);

  const handleAddGoal = async (e) => {
    e.preventDefault();
    try {
      setSavingGoal(true);
      await api.createGrowthGoal({
        goal_type: goalForm.goal_type,
        title: goalForm.title,
        target_value: Number(goalForm.target_value),
        target_date: goalForm.target_date || null,
      });
      notify("Business goal & action plan created.");
      await loadGrowth();
    } catch (err) {
      notify(err.message || "Could not create goal.", "error");
    } finally {
      setSavingGoal(false);
    }
  };

  const handleDeleteGoal = async (goalId) => {
    try {
      await api.deleteGrowthGoal(goalId);
      notify("Goal removed.");
      await loadGrowth();
    } catch (err) {
      notify(err.message || "Could not remove goal.", "error");
    }
  };

  if (loading) return <div className="panel">Analyzing your studio metrics from MySQL...</div>;
  if (!report) return <div className="panel">Unable to load growth analytics right now.</div>;

  const m = report.metrics;

  return (
    <div style={{ display: "grid", gap: 24 }}>
      {report.is_preliminary && (
        <div className="notice-banner" style={{ margin: 0 }}>
          <strong>Preliminary Suggestions Notice:</strong> Your studio currently has {m.total_orders}{" "}
          recorded order(s). Metrics below reflect actual MySQL records, while growth tips include
          starter recommendations until more sales history accumulates.
        </div>
      )}

      {/* KPIs */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <span>Total Revenue</span>
          <strong>₹{Number(m.revenue).toLocaleString("en-IN")}</strong>
        </div>
        <div className="kpi-card">
          <span>Estimated Profit*</span>
          <strong>₹{Number(m.estimated_profit).toLocaleString("en-IN")}</strong>
        </div>
        <div className="kpi-card">
          <span>Total Orders</span>
          <strong>{m.total_orders}</strong>
        </div>
        <div className="kpi-card">
          <span>Units Sold</span>
          <strong>{m.total_sales_units}</strong>
        </div>
      </div>

      <p style={{ margin: "-12px 0 0", fontSize: "0.78rem", color: "var(--charcoal-soft)" }}>
        *{m.profit_note}
      </p>

      {/* AI Recommendations */}
      <div className="panel" style={{ background: "var(--beige)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
          <Sparkles size={16} color="#B77C78" />
          <span className="eyebrow">AI Business Growth Recommendations</span>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 14 }}>
          {(report.recommendations || []).map((rec, i) => (
            <div key={i} className="panel" style={{ padding: 18 }}>
              <span className="status-tag">{rec.type.replace(/_/g, " ")}</span>
              <h4 style={{ margin: "10px 0 6px", fontSize: "1.02rem" }}>{rec.title}</h4>
              <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--charcoal-soft)" }}>
                {rec.detail}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Product Performance & Inventory */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 20 }}>
        <div className="panel">
          <h3 className="serif" style={{ fontSize: "1.6rem", marginBottom: 12 }}>
            <TrendingUp size={16} style={{ marginRight: 6 }} /> Best-Selling & Preferences
          </h3>
          {report.best_selling_products?.length > 0 ? (
            <div style={{ display: "grid", gap: 10 }}>
              {report.best_selling_products.map((p) => (
                <div key={p.id} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.9rem", borderBottom: "1px solid var(--border)", paddingBottom: 8 }}>
                  <span><strong>{p.name}</strong> ({p.units_sold} sold)</span>
                  <strong>₹{p.revenue.toLocaleString("en-IN")}</strong>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: "var(--charcoal-soft)", fontSize: "0.88rem" }}>
              No completed orders recorded yet for your listings.
            </p>
          )}

          {report.customer_preferences?.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <span className="eyebrow">Category Interest</span>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
                {report.customer_preferences.map((c) => (
                  <span key={c.category} className="status-tag">
                    {c.category}: {c.units ?? c.listings}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="panel">
          <h3 className="serif" style={{ fontSize: "1.6rem", marginBottom: 12 }}>
            Inventory & Listing Health
          </h3>
          <div style={{ display: "grid", gap: 8, maxHeight: 240, overflowY: "auto" }}>
            {(report.inventory_status || []).map((p) => (
              <div key={p.id} style={{ display: "flex", justifyContent: "space-between", fontSize: "0.86rem", borderBottom: "1px solid var(--border)", paddingBottom: 6 }}>
                <span>{p.name}</span>
                <span className={`status-tag ${p.stock <= 5 ? "high" : "approved"}`}>
                  {p.stock} left · {p.image_count} img
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Business Growth Planner */}
      <div className="panel">
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <Target size={16} color="#89917B" />
          <span className="eyebrow">Business Growth Planner</span>
        </div>
        <h3 className="serif" style={{ fontSize: "1.75rem", marginBottom: 14 }}>
          Set Studio Goals & Track Progress
        </h3>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
          {GOAL_TEMPLATES.map((tpl) => (
            <button
              key={tpl.title}
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                setGoalForm({
                  ...goalForm,
                  goal_type: tpl.type,
                  title: tpl.title,
                  target_value: String(tpl.target),
                })
              }
            >
              {tpl.title}
            </button>
          ))}
        </div>

        <form onSubmit={handleAddGoal} style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr 0.8fr auto", gap: 10, alignItems: "end", marginBottom: 20 }}>
          <div className="field" style={{ margin: 0 }}>
            <label>Goal Title</label>
            <input
              className="input"
              required
              value={goalForm.title}
              onChange={(e) => setGoalForm({ ...goalForm, title: e.target.value })}
            />
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label>Metric Type</label>
            <select
              className="select"
              value={goalForm.goal_type}
              onChange={(e) => setGoalForm({ ...goalForm, goal_type: e.target.value })}
            >
              <option value="monthly_revenue">Revenue (₹)</option>
              <option value="order_count">Orders Count</option>
              <option value="product_count">Products Listed</option>
            </select>
          </div>
          <div className="field" style={{ margin: 0 }}>
            <label>Target</label>
            <input
              type="number"
              min="1"
              required
              className="input"
              value={goalForm.target_value}
              onChange={(e) => setGoalForm({ ...goalForm, target_value: e.target.value })}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-sm" disabled={savingGoal}>
            <Plus size={14} /> Add Goal
          </button>
        </form>

        {(report.goals || []).length > 0 && (
          <div style={{ display: "grid", gap: 14 }}>
            {report.goals.map((g) => (
              <div key={g.id} style={{ border: "1px solid var(--border)", padding: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                  <div>
                    <strong>{g.title}</strong>
                    <div style={{ fontSize: "0.82rem", color: "var(--charcoal-soft)" }}>
                      Progress: {g.current_value} / {g.target_value} ({g.progress_pct}%)
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-action"
                    onClick={() => handleDeleteGoal(g.id)}
                    aria-label="Delete goal"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <div style={{ height: 8, background: "var(--beige)", marginBottom: 10 }}>
                  <div style={{ height: "100%", width: `${g.progress_pct}%`, background: "var(--sage)" }} />
                </div>
                {g.action_plan?.length > 0 && (
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: "0.84rem", color: "var(--charcoal-soft)" }}>
                    {g.action_plan.map((step, idx) => (
                      <li key={idx}>{step}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
