import { Component } from "react";
import { Link } from "react-router-dom";

/**
 * ErrorBoundary — catches any JS runtime errors inside its children
 * and shows a friendly SheTrade recovery screen instead of a white page.
 */
class ErrorBoundary extends Component {
  state = { hasError: false, error: null };

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("[SheTrade] Uncaught error:", error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#FFFAFD",
          padding: "40px 20px",
          fontFamily: "var(--font-sans, sans-serif)",
        }}
      >
        <div
          style={{
            maxWidth: 520,
            textAlign: "center",
            background: "#fff",
            borderRadius: 24,
            padding: "56px 40px",
            boxShadow: "0 8px 48px rgba(84,20,95,0.10)",
            border: "1px solid rgba(232,62,140,0.12)",
          }}
        >
          {/* Icon */}
          <div
            style={{
              width: 80,
              height: 80,
              borderRadius: "50%",
              background: "linear-gradient(135deg,#FCE7F3,#F8C8E8)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 24px",
              fontSize: 36,
            }}
          >
            🌸
          </div>

          <h1
            style={{
              fontFamily: "var(--font-serif, Georgia, serif)",
              fontSize: "clamp(1.6rem,4vw,2.2rem)",
              color: "#35133D",
              margin: "0 0 10px",
            }}
          >
            Oops — something went wrong
          </h1>

          <p style={{ color: "#6b6b6b", fontSize: "0.95rem", margin: "0 0 10px" }}>
            We hit an unexpected error. Don't worry — your account and cart are safe.
          </p>

          {this.state.error?.message && (
            <p
              style={{
                fontSize: "0.78rem",
                color: "#c44",
                background: "#fff0f0",
                borderRadius: 8,
                padding: "8px 14px",
                margin: "0 0 24px",
                wordBreak: "break-word",
              }}
            >
              {this.state.error.message}
            </p>
          )}

          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null });
                window.location.href = "/";
              }}
              style={{
                background: "linear-gradient(135deg,#E83E8C,#C2185B)",
                color: "#fff",
                border: "none",
                borderRadius: 10,
                padding: "12px 28px",
                fontSize: "0.9rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Go to Homepage
            </button>
            <button
              onClick={() => window.location.reload()}
              style={{
                background: "transparent",
                color: "#54145F",
                border: "1.5px solid rgba(84,20,95,0.3)",
                borderRadius: 10,
                padding: "12px 28px",
                fontSize: "0.9rem",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
