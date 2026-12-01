import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div
      style={{
        minHeight: "80vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#FFFAFD",
        padding: "60px 20px",
        fontFamily: "var(--font-sans, sans-serif)",
      }}
    >
      <div style={{ maxWidth: 520, textAlign: "center" }}>
        {/* Large 404 */}
        <div
          style={{
            fontSize: "clamp(5rem,15vw,9rem)",
            fontFamily: "var(--font-serif, Georgia, serif)",
            fontWeight: 700,
            background: "linear-gradient(135deg,#E83E8C,#54145F)",
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            lineHeight: 1,
            marginBottom: 8,
          }}
        >
          404
        </div>

        <h1
          style={{
            fontFamily: "var(--font-serif, Georgia, serif)",
            fontSize: "clamp(1.5rem,4vw,2rem)",
            color: "#35133D",
            margin: "0 0 12px",
          }}
        >
          Page not found
        </h1>

        <p style={{ color: "#6b6b6b", fontSize: "0.95rem", margin: "0 0 32px", lineHeight: 1.6 }}>
          Looks like this page wandered off. Let's get you back to discovering beautiful
          handmade products from women entrepreneurs.
        </p>

        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <Link
            to="/"
            style={{
              background: "linear-gradient(135deg,#E83E8C,#C2185B)",
              color: "#fff",
              border: "none",
              borderRadius: 10,
              padding: "12px 28px",
              fontSize: "0.9rem",
              fontWeight: 600,
              textDecoration: "none",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            🏠 Go to Homepage
          </Link>
          <Link
            to="/shop"
            style={{
              background: "transparent",
              color: "#54145F",
              border: "1.5px solid rgba(84,20,95,0.3)",
              borderRadius: 10,
              padding: "12px 28px",
              fontSize: "0.9rem",
              fontWeight: 600,
              textDecoration: "none",
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            🛍️ Browse Shop
          </Link>
        </div>
      </div>
    </div>
  );
}
