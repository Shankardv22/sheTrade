import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Camera, Menu, ShoppingCart, X } from "lucide-react";
import { useStore } from "../hooks/useStore";
import CameraScannerModal from "./CameraScannerModal";

export default function Navbar() {
  const { user, cartCount, logout } = useStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setMobileOpen(false);
    navigate(`/shop${searchQuery.trim() ? `?search=${encodeURIComponent(searchQuery.trim())}` : ""}`);
  };

  const handleCameraCaptured = (file) => {
    setScannerOpen(false);
    navigate("/visual-search", { state: { capturedFile: file, capturedAt: Date.now() } });
  };

  /* Decide where the account button goes */
  const accountPath =
    user?.role === "admin"   ? "/admin"              :
    user?.role === "seller"  ? "/seller"             : "/account";

  const accountLabel =
    user?.role === "admin"   ? "Admin Panel"         :
    user?.role === "seller"  ? "Seller Studio"       :
    user                     ? user.name?.split(" ")[0] || "Account" : null;

  return (
    <>
      {/* ── Announcement Bar ── */}
      <div className="announcement-bar">
        <span>Empowering Women Entrepreneurs</span>
        <span className="announcement-bar-sep">|</span>
        <span>Supporting Local Businesses</span>
        <span className="announcement-bar-sep">|</span>
        <span>Growing Together</span>
      </div>

      {/* ── Main Header ── */}
      <header className="site-header">
        <div className="container header-inner">

          {/* ── Hamburger (mobile only) ── */}
          <button className="mobile-menu-btn" aria-label="Open menu" onClick={() => setMobileOpen(true)}>
            <Menu size={22} />
          </button>

          {/* ── Brand ── */}
          <Link to="/" className="st-brand" aria-label="SheTrade home">
            {/* Leaf SVG */}
            <svg width="30" height="30" viewBox="0 0 30 30" fill="none" aria-hidden="true">
              <path d="M15 26 C8 19 4 12 7 7 C10 2 20 1 24 7 C28 13 23 22 15 26Z" fill="#E83E8C" />
              <path d="M15 26 L15 8"   stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
              <path d="M15 16 C12 13 9 12 7 13" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
              <path d="M15 20 C18 17 21 16 23 17" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
            <span className="st-brand-text">
              She<span className="st-brand-accent">Trade</span>
              <small className="st-brand-tag">SHOP • SUPPORT • EMPOWER</small>
            </span>
          </Link>

          {/* ── Desktop Nav ── */}
          <nav className="main-nav" aria-label="Primary navigation">
            <NavLink to="/"      end className="nav-link">Home</NavLink>
            <NavLink to="/shop"      className="nav-link">Shop</NavLink>
            <NavLink to="/about"     className="nav-link">Our Story</NavLink>
          </nav>

          {/* ── Right actions ── */}
          <div className="header-actions">

            {/* Inline search bar */}
            <div className="st-search-bar hide-sm">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#E83E8C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <form onSubmit={handleSearchSubmit} style={{ flex: 1 }}>
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search handmade products…"
                  aria-label="Search products"
                />
              </form>
              <button type="button" onClick={() => setScannerOpen(true)} aria-label="Visual search" className="st-cam-btn">
                <Camera size={15} color="#E83E8C" />
              </button>
            </div>

            {/* Cart */}
            <Link to="/cart" className="icon-action" aria-label="Shopping cart" style={{ position: "relative" }}>
              <ShoppingCart size={20} />
              {cartCount > 0 && <span className="count-pill">{cartCount}</span>}
            </Link>

            {/* Login / Sign Up OR account button */}
            {user ? (
              <Link to={accountPath} className="st-auth-btn">
                {accountLabel}
              </Link>
            ) : (
              <Link to="/auth" className="st-auth-btn">
                Login / Sign Up
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* ── Mobile Drawer ── */}
      {mobileOpen && (
        <div className="mobile-drawer" onClick={() => setMobileOpen(false)}>
          <div className="mobile-drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="st-brand-text" style={{ fontSize: "1.3rem" }}>
                She<span className="st-brand-accent">Trade</span>
              </span>
              <button className="icon-action" onClick={() => setMobileOpen(false)} aria-label="Close menu">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSearchSubmit} style={{ display: "flex", gap: 8 }}>
              <input className="input" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search products…" />
              <button type="submit" className="btn btn-primary btn-sm">Go</button>
            </form>

            <div className="mobile-drawer-links">
              <Link to="/"      onClick={() => setMobileOpen(false)}>Home</Link>
              <Link to="/shop"  onClick={() => setMobileOpen(false)}>Shop</Link>
              <Link to="/about" onClick={() => setMobileOpen(false)}>Our Story</Link>
              <Link to="/cart"  onClick={() => setMobileOpen(false)}>Cart ({cartCount})</Link>
              {user ? (
                <>
                  <Link to={accountPath} onClick={() => setMobileOpen(false)}>My Account</Link>
                  <button className="btn btn-secondary btn-sm" onClick={() => { logout(); setMobileOpen(false); }}>Sign Out</button>
                </>
              ) : (
                <Link to="/auth" onClick={() => setMobileOpen(false)} className="btn btn-primary btn-sm">Login / Sign Up</Link>
              )}
            </div>
          </div>
        </div>
      )}

      <CameraScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onCaptureFile={handleCameraCaptured}
      />
    </>
  );
}
