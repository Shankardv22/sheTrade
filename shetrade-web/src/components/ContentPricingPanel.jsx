import { useState } from "react";
import { Calculator, Copy, FileText, Sparkles } from "lucide-react";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";

export default function ContentPricingPanel({ onApplyToNewProduct }) {
  const { categories, notify } = useStore();

  // Description Generator state
  const [descForm, setDescForm] = useState({
    product_name: "",
    category: categories[0]?.category_name || "Homemade Chocolates",
    materials: "",
    colour: "",
    features: "",
  });
  const [generated, setGenerated] = useState(null);
  const [genLoading, setGenLoading] = useState(false);

  // Smart Pricing state
  const [priceForm, setPriceForm] = useState({
    category: categories[0]?.category_name || "Homemade Chocolates",
    material_cost: "120",
    packaging_cost: "25",
    labour_cost: "60",
    other_expenses: "15",
    desired_margin_pct: "35",
  });
  const [pricing, setPricing] = useState(null);
  const [priceLoading, setPriceLoading] = useState(false);

  const handleGenerate = async (e) => {
    e.preventDefault();
    try {
      setGenLoading(true);
      const res = await api.generateDescription(descForm);
      setGenerated(res);
      notify("Listing copy drafted for your review.");
    } catch (err) {
      notify(err.message || "Could not generate description.", "error");
    } finally {
      setGenLoading(false);
    }
  };

  const handleCalculatePrice = async (e) => {
    e.preventDefault();
    try {
      setPriceLoading(true);
      const res = await api.calculateSmartPrice({
        category: priceForm.category,
        material_cost: Number(priceForm.material_cost || 0),
        packaging_cost: Number(priceForm.packaging_cost || 0),
        labour_cost: Number(priceForm.labour_cost || 0),
        other_expenses: Number(priceForm.other_expenses || 0),
        desired_margin_pct: Number(priceForm.desired_margin_pct || 35),
      });
      setPricing(res);
    } catch (err) {
      notify(err.message || "Could not calculate price.", "error");
    } finally {
      setPriceLoading(false);
    }
  };

  const copyText = (text, label) => {
    navigator.clipboard?.writeText(text);
    notify(`${label} copied.`);
  };

  return (
    <div style={{ display: "grid", gap: 24 }}>
      {/* Description Generator */}
      <div className="panel">
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <FileText size={16} color="#B77C78" />
          <span className="eyebrow">AI Product Description Generator</span>
        </div>
        <h2 className="serif" style={{ fontSize: "1.9rem", marginBottom: 8 }}>
          Draft Clear Titles, Features & Captions
        </h2>
        <p style={{ color: "var(--charcoal-soft)", fontSize: "0.9rem", marginBottom: 18 }}>
          Review and customize every generated line before saving to your product listing.
        </p>

        <form onSubmit={handleGenerate} style={{ display: "grid", gap: 14 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <div className="field" style={{ margin: 0 }}>
              <label>Product Name</label>
              <input
                className="input"
                required
                value={descForm.product_name}
                onChange={(e) => setDescForm({ ...descForm, product_name: e.target.value })}
                placeholder="e.g., Saffron Rose Almond Chocolate Bark"
              />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label>Category</label>
              <select
                className="select"
                value={descForm.category}
                onChange={(e) => setDescForm({ ...descForm, category: e.target.value })}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.category_name}>
                    {c.category_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <div className="field" style={{ margin: 0 }}>
              <label>Materials / Ingredients</label>
              <input
                className="input"
                value={descForm.materials}
                onChange={(e) => setDescForm({ ...descForm, materials: e.target.value })}
                placeholder="70% dark cocoa, roasted almonds, dried rose"
              />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label>Colour / Tone</label>
              <input
                className="input"
                value={descForm.colour}
                onChange={(e) => setDescForm({ ...descForm, colour: e.target.value })}
                placeholder="Deep Cocoa / Rose"
              />
            </div>
          </div>

          <div className="field" style={{ margin: 0 }}>
            <label>Main Features (comma separated)</label>
            <input
              className="input"
              value={descForm.features}
              onChange={(e) => setDescForm({ ...descForm, features: e.target.value })}
              placeholder="No preservatives, 200g keepsake kraft box, ideal for Diwali gifting"
            />
          </div>

          <div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={genLoading}>
              <Sparkles size={14} /> {genLoading ? "Generating..." : "Generate Listing Copy"}
            </button>
          </div>
        </form>

        {generated && (
          <div style={{ marginTop: 22, paddingTop: 18, borderTop: "1px solid var(--border)", display: "grid", gap: 12 }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="eyebrow">Suggested Title</span>
                <button type="button" className="icon-action" onClick={() => copyText(generated.title, "Title")}>
                  <Copy size={13} /> Copy
                </button>
              </div>
              <strong style={{ fontSize: "1.08rem" }}>{generated.title}</strong>
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="eyebrow">Product Description</span>
                <button type="button" className="icon-action" onClick={() => copyText(generated.description, "Description")}>
                  <Copy size={13} /> Copy
                </button>
              </div>
              <p style={{ margin: "4px 0 0", color: "var(--charcoal-soft)", fontSize: "0.92rem" }}>
                {generated.description}
              </p>
            </div>

            <div>
              <span className="eyebrow">Key Features</span>
              <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: "0.88rem" }}>
                {generated.key_features?.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>

            <div>
              <span className="eyebrow">Search Keywords</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                {generated.keywords?.map((kw) => (
                  <span key={kw} className="status-tag">
                    {kw}
                  </span>
                ))}
              </div>
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span className="eyebrow">Marketing Caption</span>
                <button type="button" className="icon-action" onClick={() => copyText(generated.marketing_caption, "Caption")}>
                  <Copy size={13} /> Copy
                </button>
              </div>
              <p style={{ margin: "4px 0 0", fontSize: "0.88rem", color: "var(--charcoal-soft)" }}>
                {generated.marketing_caption}
              </p>
            </div>

            {onApplyToNewProduct && (
              <div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() =>
                    onApplyToNewProduct({
                      product_name: generated.title,
                      category: descForm.category,
                      description: `${generated.description}\n\nHighlights:\n• ${generated.key_features.join("\n• ")}`,
                      price: pricing?.suggested_selling_price ? String(pricing.suggested_selling_price) : "",
                    })
                  }
                >
                  Approve & Use in New Product Form →
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Smart Pricing Assistant */}
      <div className="panel">
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <Calculator size={16} color="#89917B" />
          <span className="eyebrow">Smart Pricing Assistant</span>
        </div>
        <h2 className="serif" style={{ fontSize: "1.9rem", marginBottom: 8 }}>
          Cost-Plus & Market Benchmark Calculator
        </h2>

        <form onSubmit={handleCalculatePrice} style={{ display: "grid", gap: 14 }}>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
            <div className="field" style={{ margin: 0 }}>
              <label>Category</label>
              <select
                className="select"
                value={priceForm.category}
                onChange={(e) => setPriceForm({ ...priceForm, category: e.target.value })}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.category_name}>
                    {c.category_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label>Material Cost (₹)</label>
              <input
                type="number"
                min="0"
                className="input"
                value={priceForm.material_cost}
                onChange={(e) => setPriceForm({ ...priceForm, material_cost: e.target.value })}
              />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label>Packaging Cost (₹)</label>
              <input
                type="number"
                min="0"
                className="input"
                value={priceForm.packaging_cost}
                onChange={(e) => setPriceForm({ ...priceForm, packaging_cost: e.target.value })}
              />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label>Labour Cost (₹)</label>
              <input
                type="number"
                min="0"
                className="input"
                value={priceForm.labour_cost}
                onChange={(e) => setPriceForm({ ...priceForm, labour_cost: e.target.value })}
              />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label>Other Expenses (₹)</label>
              <input
                type="number"
                min="0"
                className="input"
                value={priceForm.other_expenses}
                onChange={(e) => setPriceForm({ ...priceForm, other_expenses: e.target.value })}
              />
            </div>
            <div className="field" style={{ margin: 0 }}>
              <label>Desired Margin (%)</label>
              <input
                type="number"
                min="5"
                max="80"
                className="input"
                value={priceForm.desired_margin_pct}
                onChange={(e) => setPriceForm({ ...priceForm, desired_margin_pct: e.target.value })}
              />
            </div>
          </div>

          <div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={priceLoading}>
              <Calculator size={14} /> {priceLoading ? "Calculating..." : "Calculate Smart Selling Price"}
            </button>
          </div>
        </form>

        {pricing && (
          <div style={{ marginTop: 22 }}>
            <div className="kpi-grid">
              <div className="kpi-card">
                <span>Total Cost</span>
                <strong>₹{pricing.total_cost}</strong>
              </div>
              <div className="kpi-card">
                <span>Suggested Price</span>
                <strong>₹{pricing.suggested_selling_price}</strong>
              </div>
              <div className="kpi-card">
                <span>Expected Profit</span>
                <strong>₹{pricing.expected_profit}</strong>
              </div>
              <div className="kpi-card">
                <span>Profit Margin</span>
                <strong>{pricing.profit_margin_pct}%</strong>
              </div>
            </div>

            <div className="notice-banner" style={{ margin: 0 }}>
              <strong>{pricing.positioning}:</strong> {pricing.advice} (SheTrade{" "}
              {pricing.market_benchmark.category} range: ₹{pricing.market_benchmark.min_price}–₹
              {pricing.market_benchmark.max_price}).
              <div style={{ fontSize: "0.78rem", marginTop: 6, color: "var(--charcoal-soft)" }}>
                {pricing.disclaimer}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
