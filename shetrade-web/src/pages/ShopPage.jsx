import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";
import { translateCategory } from "../utils/i18nHelpers";
import ProductCard from "../components/ProductCard";
import BackButton from "../components/BackButton";

const DEPARTMENTS = ["All", "Food", "Beauty", "Fashion", "Jewellery", "Home Decor"];

const PRICE_RANGES = [
  { labelKey: "common.all", min: "", max: "" },
  { label: "< ₹300", min: "", max: "300" },
  { label: "₹300 – ₹600", min: "300", max: "600" },
  { label: "≥ ₹600", min: "600", max: "" },
];

export default function ShopPage() {
  const { categories } = useStore();
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get("search") || "";
  const category = searchParams.get("category") || "All";
  const minPrice = searchParams.get("minPrice") || "";
  const maxPrice = searchParams.get("maxPrice") || "";
  const sort = searchParams.get("sort") || "newest";

  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [mobileFilters, setMobileFilters] = useState(false);

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || (key === "category" && value === "All") || (key === "sort" && value === "newest")) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next);
  };

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        setError("");
        const res = await api.getProducts({
          search: search.trim(),
          category: category === "All" ? "" : category,
          minPrice,
          maxPrice,
          sort,
        });
        if (active) setProducts(res.products || []);
      } catch (err) {
        if (active) setError(err.message || "Could not load catalog.");
      } finally {
        if (active) setLoading(false);
      }
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, category, minPrice, maxPrice, sort]);

  const resetFilters = () => {
    setSearchParams({});
  };

  return (
    <div className="section">
      <div className="container">
        <BackButton fallbackTo="/" />

        <div style={{ marginBottom: 28 }}>
          <span className="eyebrow">{t("shop.eyebrow")}</span>
          <h1 className="serif" style={{ fontSize: "clamp(2.2rem, 4vw, 3.2rem)", marginTop: 8 }}>
            {category === "All" ? t("shop.title") : translateCategory(category, t)}
          </h1>
          <p style={{ color: "var(--charcoal-soft)", maxWidth: 620, marginTop: 8 }}>
            {t("shop.subtitle")}
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 18 }}>
            {DEPARTMENTS.map((dept) => (
              <button
                key={dept}
                type="button"
                className={`btn btn-sm ${category === dept ? "btn-primary" : "btn-outline"}`}
                onClick={() => updateParam("category", dept)}
              >
                {translateCategory(dept, t)}
              </button>
            ))}
          </div>
        </div>

        <div className="shop-layout">
          {/* Sidebar Filters */}
          <aside className={`filter-panel ${mobileFilters ? "open" : ""}`}>
            <div className="filter-group">
              <h4>{t("shop.searchLabel")}</h4>
              <div style={{ position: "relative" }}>
                <input
                  className="input"
                  value={search}
                  onChange={(e) => updateParam("search", e.target.value)}
                  placeholder={t("nav.searchPlaceholder")}
                  style={{ paddingLeft: 34 }}
                />
                <Search
                  size={15}
                  style={{ position: "absolute", left: 11, top: 13, color: "var(--charcoal-soft)" }}
                />
              </div>
            </div>

            <div className="filter-group">
              <h4>{t("shop.subcategoryFilterLabel")}</h4>
              <button
                type="button"
                className={`filter-option ${category === "All" ? "active" : ""}`}
                onClick={() => updateParam("category", "All")}
              >
                <span>{t("categories.All")}</span>
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`filter-option ${category === cat.category_name ? "active" : ""}`}
                  onClick={() => updateParam("category", cat.category_name)}
                >
                  <span>{translateCategory(cat.category_name, t)}</span>
                  <span style={{ fontSize: "0.75rem" }}>{cat.product_count}</span>
                </button>
              ))}
            </div>

            <div className="filter-group">
              <h4>{t("common.price")}</h4>
              {PRICE_RANGES.map((range, i) => {
                const isSelected = minPrice === range.min && maxPrice === range.max;
                return (
                  <button
                    key={i}
                    type="button"
                    className={`filter-option ${isSelected ? "active" : ""}`}
                    onClick={() => {
                      const next = new URLSearchParams(searchParams);
                      if (range.min) next.set("minPrice", range.min);
                      else next.delete("minPrice");
                      if (range.max) next.set("maxPrice", range.max);
                      else next.delete("maxPrice");
                      setSearchParams(next);
                    }}
                  >
                    {range.labelKey ? t(range.labelKey) : range.label}
                  </button>
                );
              })}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 12 }}>
                <input
                  type="number"
                  min="0"
                  className="input"
                  placeholder={t("shop.minPrice")}
                  value={minPrice}
                  onChange={(e) => updateParam("minPrice", e.target.value)}
                />
                <input
                  type="number"
                  min="0"
                  className="input"
                  placeholder={t("shop.maxPrice")}
                  value={maxPrice}
                  onChange={(e) => updateParam("maxPrice", e.target.value)}
                />
              </div>
            </div>

            <button type="button" className="btn btn-secondary btn-sm btn-full" onClick={resetFilters}>
              {t("common.reset")}
            </button>
          </aside>

          {/* Product Grid */}
          <div>
            <div className="shop-toolbar">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm mobile-menu-btn"
                  onClick={() => setMobileFilters((v) => !v)}
                >
                  <SlidersHorizontal size={14} /> {t("common.filter")}
                </button>
                <span style={{ fontSize: "0.88rem", color: "var(--charcoal-soft)" }}>
                  {loading
                    ? t("common.loading")
                    : t("shop.showingCount", { count: products.length })}
                </span>
                {(category !== "All" || search || minPrice || maxPrice) && (
                  <button
                    type="button"
                    className="icon-action"
                    onClick={resetFilters}
                    style={{ fontSize: "0.78rem", color: "var(--rose-deep)" }}
                  >
                    <X size={13} /> {t("common.reset")}
                  </button>
                )}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <label htmlFor="shop-sort" style={{ fontSize: "0.8rem", color: "var(--charcoal-soft)" }}>
                  {t("shop.sortLabel")}
                </label>
                <select
                  id="shop-sort"
                  className="select"
                  style={{ width: "auto", minWidth: 185 }}
                  value={sort}
                  onChange={(e) => updateParam("sort", e.target.value)}
                >
                  <option value="newest">{t("shop.sortNewest")}</option>
                  <option value="best_selling">{t("shop.sortBestSelling")}</option>
                  <option value="price_asc">{t("shop.sortPriceAsc")}</option>
                  <option value="price_desc">{t("shop.sortPriceDesc")}</option>
                </select>
              </div>
            </div>

            {error && (
              <div className="notice-banner">
                <strong>Error:</strong> {error}
              </div>
            )}

            {loading ? (
              <div className="product-grid">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} style={{ background: "var(--beige)", aspectRatio: "1/1.2" }} />
                ))}
              </div>
            ) : products.length === 0 ? (
              <div className="panel" style={{ textAlign: "center", padding: "56px 24px" }}>
                <h3 className="serif" style={{ fontSize: "1.8rem", marginBottom: 8 }}>
                  {t("shop.emptyTitle")}
                </h3>
                <p style={{ color: "var(--charcoal-soft)", marginBottom: 20 }}>
                  {t("shop.emptyBody")}
                </p>
                <button type="button" className="btn btn-primary" onClick={resetFilters}>
                  {t("common.viewAll")}
                </button>
              </div>
            ) : (
              <div className="product-grid">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
