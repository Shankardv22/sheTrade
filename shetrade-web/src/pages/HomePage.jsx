import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle, Heart, RefreshCw, ShoppingBag, Sparkles, Star, Truck } from "lucide-react";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";
import ProductCard from "../components/ProductCard";

/* ─── Hero slideshow — 8 handmade-product images, no controls ─── */
const HERO_SLIDES = [
  { src: "/images/jhumka-1.jpg",         alt: "Handmade jewellery by Indian artisan"          },
  { src: "/images/chocolate-3.jpg",      alt: "Homemade chocolates and sweets"                },
  { src: "/images/handbag-1.jpg",        alt: "Handcrafted bags and handbags"                 },
  { src: "/images/soap-1.jpg",           alt: "Natural handmade soaps"                        },
  { src: "/images/stole-1.jpg",          alt: "Traditional Indian clothing and stoles"        },
  { src: "/images/craft-1.jpg",          alt: "Beautiful Indian handicrafts"                  },
  { src: "/images/decor-1.jpg",          alt: "Handmade home decoration products"             },
  { src: "/images/terracotta-neck-1.jpg",alt: "Handmade terracotta accessories"               },
];

const CATEGORIES = [
  { key: "Food",      label: "Food & Chocolates", image: "/images/chocolate-3.jpg",   filter: "Food"      },
  { key: "Fashion",   label: "Handmade Bags",      image: "/images/handbag-1.jpg",     filter: "Fashion"   },
  { key: "Beauty",    label: "Natural Beauty",     image: "/images/beauty-gift-1.jpg", filter: "Beauty"    },
  { key: "Jewellery", label: "Jewellery",           image: "/images/jhumka-1.jpg",      filter: "Jewellery" },
];

const FEATURES = [
  { icon: <CheckCircle size={20} />, label: "Thoughtfully Made",     desc: "Each product crafted by hand"  },
  { icon: <Truck size={20} />,       label: "Delivered with Care",    desc: "Safe & speedy shipping"        },
  { icon: <Heart size={20} />,       label: "Women-Owned Businesses", desc: "100% women-led studios"        },
  { icon: <Sparkles size={20} />,    label: "Smarter Discovery",      desc: "AI-powered product search"     },
];

/* ─── Small loading skeleton ─── */
function ProductSkeleton() {
  return (
    <div style={{
      borderRadius: 16, overflow: "hidden",
      background: "#fff", boxShadow: "0 2px 12px rgba(84,20,95,0.07)",
      animation: "st-skeleton-pulse 1.4s ease-in-out infinite",
    }}>
      <div style={{ height: 220, background: "linear-gradient(90deg,#f0e6f6,#f9d0e4,#f0e6f6)", backgroundSize: "200% 100%" }} />
      <div style={{ padding: "14px 16px", display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ height: 14, borderRadius: 7, background: "#f0e6f6", width: "70%" }} />
        <div style={{ height: 12, borderRadius: 7, background: "#f0e6f6", width: "50%" }} />
        <div style={{ height: 16, borderRadius: 7, background: "#fce7f3", width: "40%" }} />
      </div>
    </div>
  );
}

/* ─── Product section ─── */
function ProductSection({ title, eyebrow, products, loading, error, onRetry, emptyMsg }) {
  if (loading) return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))", gap: 20 }}>
      {[1,2,3,4].map(k => <ProductSkeleton key={k} />)}
    </div>
  );

  if (error) return (
    <div style={{ textAlign: "center", padding: "40px 20px", color: "#E83E8C" }}>
      <p style={{ marginBottom: 14, color: "#6b6b6b" }}>{error}</p>
      <button onClick={onRetry}
        style={{ display: "inline-flex", alignItems: "center", gap: 8,
          padding: "10px 22px", background: "linear-gradient(135deg,#E83E8C,#c01c72)",
          color: "#fff", border: "none", borderRadius: 24, cursor: "pointer", fontWeight: 600 }}>
        <RefreshCw size={15} /> Try Again
      </button>
    </div>
  );

  if (!products.length) return (
    <p style={{ textAlign: "center", color: "#888", padding: "30px 0" }}>{emptyMsg || "No products found."}</p>
  );

  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))", gap: 20 }}>
      {products.map(p => <ProductCard key={p.id} product={p} />)}
    </div>
  );
}

/* ═══════════════════════════════════════════
   MAIN PAGE
═══════════════════════════════════════════*/
export default function HomePage() {
  const { addToCart, toggleWishlist, isWishlisted } = useStore();

  /* ── Auto slideshow ── */
  const [slide, setSlide] = useState(0);
  const [fading, setFading] = useState(false);
  const timer = useRef(null);

  useEffect(() => {
    timer.current = setInterval(() => {
      setFading(true);
      setTimeout(() => { setSlide(s => (s + 1) % HERO_SLIDES.length); setFading(false); }, 500);
    }, 3500);
    return () => clearInterval(timer.current);
  }, []);

  /* ── Products ── */
  const [featured,  setFeatured]  = useState([]);
  const [trending,  setTrending]  = useState([]);
  const [newArr,    setNewArr]    = useState([]);
  const [loadState, setLoadState] = useState({ featured: true, trending: true, newArr: true });
  const [errState,  setErrState]  = useState({ featured: null,  trending: null,  newArr: null  });

  const fetchSection = async (key, params, setter) => {
    setLoadState(s => ({ ...s, [key]: true }));
    setErrState(s => ({ ...s, [key]: null }));
    try {
      const res = await api.getProducts(params);
      setter((res.products || []).slice(0, 8));
    } catch (err) {
      setErrState(s => ({ ...s, [key]: err.message || "Failed to load products." }));
    } finally {
      setLoadState(s => ({ ...s, [key]: false }));
    }
  };

  useEffect(() => { fetchSection("featured", { featured: 1 },   setFeatured); }, []);
  useEffect(() => { fetchSection("trending", { trending: 1 },   setTrending); }, []);
  useEffect(() => { fetchSection("newArr",   { new_arrival: 1 }, setNewArr);  }, []);

  return (
    <div>
      {/* ═══════════════════════════════════════
          HERO
      ════════════════════════════════════════ */}
      <section className="st-hero">
        <div className="st-hero-orb st-hero-orb-1" aria-hidden="true" />
        <div className="st-hero-orb st-hero-orb-2" aria-hidden="true" />

        <div className="st-hero-copy">
          <span className="st-hero-eyebrow">MADE WITH LOVE. MADE BY HER.</span>
          <h1 className="st-hero-h1 serif">
            Small businesses.<br />
            Beautiful things.<br />
            <em>Bigger dreams.</em>
          </h1>
          <p className="st-hero-lead">
            Discover handmade, homemade &amp; truly unique finds from women
            entrepreneurs across India. Every purchase has a purpose.
          </p>
          <Link to="/shop" className="st-hero-btn">
            Explore the Collection <ArrowRight size={17} />
          </Link>
          <svg className="st-hero-leaf" viewBox="0 0 120 190" fill="none" aria-hidden="true">
            <path d="M60 180 C28 148 8 104 18 62 C28 20 72 4 94 30 C116 56 106 118 60 180Z" fill="#E83E8C" />
            <path d="M60 180 L60 48" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M60 110 C46 96 32 94 24 100" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M60 140 C74 126 88 124 96 130" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </div>

        <div className="st-hero-media" aria-hidden="true">
          <div className="st-hero-gradient" />
          <img
            key={slide}
            src={HERO_SLIDES[slide].src}
            alt={HERO_SLIDES[slide].alt}
            className={`st-hero-img${fading ? " fading" : ""}`}
          />
        </div>
      </section>

      {/* ═══════════════════════════════════════
          FEATURE STRIP
      ════════════════════════════════════════ */}
      <div className="feature-strip">
        {FEATURES.map(f => (
          <div key={f.label} className="feature-strip-item">
            <div className="feature-strip-icon">{f.icon}</div>
            <div className="feature-strip-text">
              <strong>{f.label}</strong>
              <span>{f.desc}</span>
            </div>
          </div>
        ))}
      </div>

      {/* ═══════════════════════════════════════
          SHOP BY CATEGORY
      ════════════════════════════════════════ */}
      <section className="section section-white">
        <div className="container">
          <div style={{ textAlign: "center", marginBottom: 36 }}>
            <span className="eyebrow" style={{ color: "var(--magenta)" }}>
              A LITTLE SOMETHING FOR EVERY YOU
            </span>
            <h2 className="serif" style={{ fontSize: "clamp(2rem,3.5vw,2.8rem)", color: "var(--plum)", marginTop: 10 }}>
              Discover your kind of special
            </h2>
          </div>
          <div className="st-categories-grid">
            {CATEGORIES.map(cat => (
              <Link key={cat.key} to={`/shop?category=${encodeURIComponent(cat.filter)}`} className="st-category-card">
                <div className="st-category-card-img">
                  <img src={cat.image} alt={cat.label} />
                </div>
                <div className="st-category-card-label">
                  <span>{cat.label}</span>
                  <em>→</em>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════
          FEATURED PRODUCTS
      ════════════════════════════════════════ */}
      <section className="section" style={{ background: "#FFFAFD" }}>
        <div className="container">
          <div className="st-section-header">
            <div>
              <span className="eyebrow" style={{ color: "var(--magenta)" }}>HANDPICKED FOR YOU</span>
              <h2 className="serif" style={{ color: "var(--plum)", margin: "8px 0 0" }}>
                Featured Products
              </h2>
            </div>
            <Link to="/shop?featured=1" className="btn btn-outline" style={{ alignSelf: "flex-end" }}>
              View All <ArrowRight size={15} />
            </Link>
          </div>
          <ProductSection
            title="Featured"
            products={featured}
            loading={loadState.featured}
            error={errState.featured}
            onRetry={() => fetchSection("featured", { featured: 1 }, setFeatured)}
            emptyMsg="No featured products yet — check back soon!"
          />
        </div>
      </section>

      {/* ═══════════════════════════════════════
          TRENDING NOW
      ════════════════════════════════════════ */}
      <section className="section section-pink">
        <div className="container">
          <div className="st-section-header">
            <div>
              <span className="eyebrow" style={{ color: "var(--magenta)" }}>WHAT EVERYONE'S LOVING</span>
              <h2 className="serif" style={{ color: "var(--plum)", margin: "8px 0 0" }}>
                Trending Now
              </h2>
            </div>
            <Link to="/shop?trending=1" className="btn btn-outline" style={{ alignSelf: "flex-end" }}>
              See More <ArrowRight size={15} />
            </Link>
          </div>
          <ProductSection
            title="Trending"
            products={trending}
            loading={loadState.trending}
            error={errState.trending}
            onRetry={() => fetchSection("trending", { trending: 1 }, setTrending)}
            emptyMsg="Trending products are loading soon!"
          />
        </div>
      </section>

      {/* ═══════════════════════════════════════
          NEW ARRIVALS
      ════════════════════════════════════════ */}
      <section className="section section-white">
        <div className="container">
          <div className="st-section-header">
            <div>
              <span className="eyebrow" style={{ color: "var(--magenta)" }}>JUST ARRIVED</span>
              <h2 className="serif" style={{ color: "var(--plum)", margin: "8px 0 0" }}>
                New Arrivals
              </h2>
            </div>
            <Link to="/shop?new_arrival=1" className="btn btn-outline" style={{ alignSelf: "flex-end" }}>
              Explore All <ArrowRight size={15} />
            </Link>
          </div>
          <ProductSection
            title="New Arrivals"
            products={newArr}
            loading={loadState.newArr}
            error={errState.newArr}
            onRetry={() => fetchSection("newArr", { new_arrival: 1 }, setNewArr)}
            emptyMsg="New arrivals coming soon!"
          />
        </div>
      </section>

      {/* ═══════════════════════════════════════
          AI SHOPPING ASSISTANT BANNER
      ════════════════════════════════════════ */}
      <section className="section" style={{ background: "linear-gradient(135deg,#54145F,#35133D)" }}>
        <div className="container" style={{ textAlign: "center", maxWidth: 700 }}>
          <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center",
            width: 60, height: 60, borderRadius: "50%",
            background: "rgba(232,62,140,0.2)", marginBottom: 20 }}>
            <Sparkles size={28} color="#E83E8C" />
          </div>
          <h2 className="serif" style={{ color: "#fff", fontSize: "clamp(1.8rem,3.5vw,2.6rem)", margin: "0 0 14px" }}>
            Can't find what you're looking for?
          </h2>
          <p style={{ color: "rgba(255,255,255,0.75)", fontSize: "1.05rem", marginBottom: 28, lineHeight: 1.7 }}>
            Our AI Shopping Assistant can help you discover unique handmade products,
            search by photo, or ask in your language.
          </p>
          <div style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap" }}>
            <Link to="/assistant" style={{
              padding: "12px 28px", background: "linear-gradient(135deg,#E83E8C,#c01c72)",
              color: "#fff", borderRadius: 28, fontWeight: 700, textDecoration: "none",
              display: "inline-flex", alignItems: "center", gap: 8 }}>
              <Sparkles size={16} /> Ask AI Assistant
            </Link>
            <Link to="/visual-search" style={{
              padding: "12px 28px", background: "rgba(255,255,255,0.12)",
              color: "#fff", borderRadius: 28, fontWeight: 600, textDecoration: "none",
              border: "1.5px solid rgba(255,255,255,0.3)",
              display: "inline-flex", alignItems: "center", gap: 8 }}>
              🔍 Visual Search
            </Link>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════
          BRAND STORY
      ════════════════════════════════════════ */}
      <section className="section section-pink" style={{ textAlign: "center" }}>
        <div className="container" style={{ maxWidth: 760 }}>
          <svg width="40" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true" style={{ margin: "0 auto 16px", display: "block" }}>
            <circle cx="20" cy="20" r="5" fill="var(--magenta)" />
            {[0,45,90,135,180,225,270,315].map((deg,i) => (
              <ellipse key={i} cx="20" cy="20" rx="4" ry="10" fill="rgba(232,62,140,0.22)"
                transform={`rotate(${deg} 20 20) translate(0 -11)`} />
            ))}
          </svg>
          <h2 className="serif" style={{ fontSize: "clamp(2rem,4vw,3rem)", color: "var(--plum)" }}>
            More than a marketplace.{" "}
            <em style={{ fontStyle: "italic", color: "var(--magenta)" }}>A movement.</em>
          </h2>
          <p style={{ marginTop: 20, fontSize: "1.05rem", color: "var(--charcoal-soft)", lineHeight: 1.75, maxWidth: 680, margin: "20px auto 32px" }}>
            We believe the most meaningful things come with a story. SheTrade brings together
            independent women makers and people who care about what they buy, creating opportunity
            with every discovery.
          </p>
          <Link to="/about" className="btn btn-primary" style={{ display: "inline-flex" }}>
            Our Story <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      {/* ═══════════════════════════════════════
          SELL WITH US CTA
      ════════════════════════════════════════ */}
      <section className="section section-white">
        <div className="container">
          <div style={{
            display: "flex", alignItems: "center", gap: 40, flexWrap: "wrap",
            background: "linear-gradient(135deg,#FCE7F3,#EDD5F5)",
            borderRadius: 24, padding: "40px 48px",
          }}>
            <div style={{ flex: 1, minWidth: 260 }}>
              <span className="eyebrow" style={{ color: "var(--magenta)" }}>WOMEN ENTREPRENEURS</span>
              <h2 className="serif" style={{ color: "var(--plum)", fontSize: "clamp(1.8rem,3vw,2.4rem)", margin: "10px 0 14px" }}>
                Ready to sell your craft?
              </h2>
              <p style={{ color: "var(--charcoal-soft)", lineHeight: 1.7, marginBottom: 24 }}>
                Join thousands of women entrepreneurs who are growing their businesses on SheTrade.
                Share your handmade products with customers who truly value them.
              </p>
              <Link to="/auth" style={{
                display: "inline-flex", alignItems: "center", gap: 8,
                padding: "13px 28px",
                background: "linear-gradient(135deg,#54145F,#35133D)",
                color: "#fff", borderRadius: 28, fontWeight: 700, textDecoration: "none" }}>
                <ShoppingBag size={17} /> Start Selling Today
              </Link>
            </div>
            <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
              {[
                { icon: "✦", label: "Free Registration" },
                { icon: "✦", label: "Easy Product Listing" },
                { icon: "✦", label: "Secure Payments" },
                { icon: "✦", label: "AI Business Tools" },
              ].map(it => (
                <div key={it.label} style={{
                  background: "#fff", borderRadius: 16, padding: "16px 20px",
                  boxShadow: "0 4px 16px rgba(84,20,95,0.1)",
                  display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
                  minWidth: 110, textAlign: "center" }}>
                  <span style={{ fontSize: "1.5rem", color: "#E83E8C" }}>{it.icon}</span>
                  <span style={{ fontSize: "0.82rem", fontWeight: 600, color: "#54145F" }}>{it.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
