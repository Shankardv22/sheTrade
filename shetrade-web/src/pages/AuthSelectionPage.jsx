import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, Eye, EyeOff, ShoppingBag, Store, CheckCircle2 } from "lucide-react";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";

/* ─── tiny reusable field ─── */
const Field = ({ label, type = "text", name, value, onChange, placeholder, required = true, hint }) => {
  const [show, setShow] = useState(false);
  const isPass = type === "password";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "#54145F", letterSpacing: "0.04em" }}>
        {label}{required && <span style={{ color: "#E83E8C" }}> *</span>}
      </label>
      <div style={{ position: "relative" }}>
        <input
          name={name}
          type={isPass ? (show ? "text" : "password") : type}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          required={required}
          style={{
            width: "100%",
            padding: isPass ? "11px 42px 11px 14px" : "11px 14px",
            border: "1.5px solid rgba(84,20,95,0.18)",
            borderRadius: 10,
            fontSize: "0.9rem",
            outline: "none",
            background: "#FFFAFD",
            color: "#35133D",
            boxSizing: "border-box",
            transition: "border-color 0.2s",
          }}
          onFocus={e => (e.target.style.borderColor = "#E83E8C")}
          onBlur={e => (e.target.style.borderColor = "rgba(84,20,95,0.18)")}
        />
        {isPass && (
          <button type="button" onClick={() => setShow(s => !s)}
            style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)",
              background: "none", border: "none", cursor: "pointer", color: "#54145F", display: "flex" }}>
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
      {hint && <span style={{ fontSize: "0.73rem", color: "#888" }}>{hint}</span>}
    </div>
  );
};

const Select = ({ label, name, value, onChange, options }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
    <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "#54145F" }}>
      {label} <span style={{ color: "#E83E8C" }}>*</span>
    </label>
    <select name={name} value={value} onChange={onChange} required
      style={{ padding: "11px 14px", border: "1.5px solid rgba(84,20,95,0.18)", borderRadius: 10,
        fontSize: "0.9rem", background: "#FFFAFD", color: "#35133D", outline: "none" }}>
      {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  </div>
);

/* ══════════════════════════════════════════════
   REGISTRATION SUCCESS SCREEN
═══════════════════════════════════════════════*/
function RegSuccessScreen({ regSuccess, onLoginNow }) {
  const isSeller = regSuccess.role === "seller";
  return (
    <div className="st-auth-page">
      <div className="st-auth-bg-orb st-auth-bg-orb-1" />
      <div className="st-auth-bg-orb st-auth-bg-orb-2" />
      <div className="st-auth-container" style={{ maxWidth: 500, textAlign: "center" }}>

        {/* Animated checkmark icon */}
        <div className="st-success-icon" style={{
          width: 90, height: 90, borderRadius: "50%",
          background: isSeller
            ? "linear-gradient(135deg,#EDD5F5,#D8B4E2)"
            : "linear-gradient(135deg,#FCE7F3,#FBCFE8)",
          display: "flex", alignItems: "center", justifyContent: "center",
          margin: "0 auto 28px",
        }}>
          <CheckCircle2 size={48} color={isSeller ? "#54145F" : "#E83E8C"} strokeWidth={1.8} />
        </div>

        {/* Main heading */}
        <h1 style={{
          fontFamily: "var(--font-serif)", fontSize: "clamp(1.6rem,4vw,2.2rem)",
          color: "#35133D", margin: "0 0 12px", lineHeight: 1.2,
        }}>
          {isSeller ? "Application Submitted!" : "Account Created Successfully!"}
        </h1>

        {/* Subtitle */}
        <p style={{ color: "#6b6b6b", fontSize: "1rem", lineHeight: 1.65, margin: "0 0 10px" }}>
          {isSeller
            ? "Your seller application has been received and is under review."
            : `Welcome to the SheTrade family, ${regSuccess.name}!`}
        </p>
        <p style={{
          color: isSeller ? "#54145F" : "#E83E8C",
          fontSize: "0.92rem", fontWeight: 600, margin: "0 0 32px",
        }}>
          {isSeller
            ? "We'll notify you once your application is approved. Usually within 1–2 business days."
            : "Your account is ready. Start discovering handmade treasures!"}
        </p>

        {/* Divider */}
        <div style={{ width: 60, height: 3, borderRadius: 2,
          background: isSeller ? "#54145F" : "#E83E8C",
          margin: "0 auto 32px" }} />

        {/* Login Now button */}
        <button onClick={onLoginNow}
          style={{
            padding: "14px 40px",
            background: isSeller
              ? "linear-gradient(135deg,#54145F,#35133D)"
              : "linear-gradient(135deg,#E83E8C,#c01c72)",
            color: "#fff", border: "none", borderRadius: 32,
            fontSize: "1rem", fontWeight: 700, cursor: "pointer",
            display: "inline-flex", alignItems: "center", gap: 10,
            boxShadow: isSeller
              ? "0 6px 24px rgba(84,20,95,0.3)"
              : "0 6px 24px rgba(232,62,140,0.3)",
            transition: "transform 0.15s, box-shadow 0.15s",
          }}
          onMouseOver={e => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = isSeller ? "0 10px 32px rgba(84,20,95,0.4)" : "0 10px 32px rgba(232,62,140,0.4)"; }}
          onMouseOut={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = isSeller ? "0 6px 24px rgba(84,20,95,0.3)" : "0 6px 24px rgba(232,62,140,0.3)"; }}
        >
          Login Now <ArrowRight size={18} />
        </button>

        <p style={{ marginTop: 20 }}>
          <Link to="/" style={{ color: "#888", fontSize: "0.83rem", textDecoration: "none" }}>
            ← Back to Home
          </Link>
        </p>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════
   LOGIN SUCCESS / WELCOME SCREEN
═══════════════════════════════════════════════*/
function LoginSuccessScreen({ loginDone }) {
  const isSeller = loginDone.role === "seller";
  const dots = ["", ".", "..", "..."];
  const [dotIdx, setDotIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setDotIdx(i => (i + 1) % dots.length), 420);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="st-auth-page">
      <div className="st-auth-bg-orb st-auth-bg-orb-1" />
      <div className="st-auth-bg-orb st-auth-bg-orb-2" />
      <div className="st-auth-container" style={{ maxWidth: 460, textAlign: "center" }}>

        {/* Pulsing checkmark */}
        <div className="st-success-icon st-login-pulse" style={{
          width: 100, height: 100, borderRadius: "50%",
          background: isSeller
            ? "linear-gradient(135deg,#EDD5F5,#D8B4E2)"
            : "linear-gradient(135deg,#FCE7F3,#FBCFE8)",
          display: "flex", alignItems: "center", justifyContent: "center",
          margin: "0 auto 32px",
        }}>
          <CheckCircle2 size={54} color={isSeller ? "#54145F" : "#E83E8C"} strokeWidth={1.6} />
        </div>

        <h1 style={{
          fontFamily: "var(--font-serif)", fontSize: "clamp(1.8rem,4vw,2.4rem)",
          color: "#35133D", margin: "0 0 10px", lineHeight: 1.2,
        }}>
          Login Successful!
        </h1>

        <p style={{ color: "#6b6b6b", fontSize: "1.05rem", margin: "0 0 6px" }}>
          Welcome to SheTrade, <strong style={{ color: isSeller ? "#54145F" : "#E83E8C" }}>{loginDone.name}</strong>!
        </p>
        <p style={{ color: "#6b6b6b", fontSize: "0.95rem", margin: "0 0 32px" }}>
          We're happy to have you here. 🌸
        </p>

        {/* Animated redirect notice */}
        <div style={{
          display: "inline-flex", alignItems: "center", gap: 10,
          background: "rgba(84,20,95,0.06)", borderRadius: 20,
          padding: "10px 22px",
        }}>
          <div className="st-spinner" />
          <span style={{ color: "#54145F", fontSize: "0.88rem", fontWeight: 500 }}>
            Redirecting you{dots[dotIdx]}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════
   MAIN COMPONENT
═══════════════════════════════════════════════*/
export default function AuthSelectionPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { loginSuccess, addToCart, categories, notify } = useStore();

  /* Scroll to top on mount */
  useEffect(() => { window.scrollTo({ top: 0, behavior: "smooth" }); }, []);

  /* Where to go after login */
  const returnTo = searchParams.get("returnTo") || null;
  const buyNow   = searchParams.get("buyNow")   === "1";
  const buyQty   = parseInt(searchParams.get("qty") || "1", 10);

  /* step: "pick" → "buyer-login"|"buyer-register"|"seller-login"|"seller-register" */
  const [step,       setStep]       = useState("pick");
  const [loading,    setLoading]    = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail,setForgotEmail]= useState("");

  /* ─── NEW: post-action screens ─── */
  const [regSuccess, setRegSuccess] = useState(null);  // { name, role } after register
  const [loginDone,  setLoginDone]  = useState(null);  // { name, role, sellerInfo } after login

  const [form, setForm] = useState({
    name: "", email: "", phone: "", password: "", confirmPassword: "",
    address: "",
    business_name: "", business_address: "",
    product_category: categories[0]?.category_name || "Handmade Jewellery",
  });

  const ch = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const role    = step.startsWith("buyer") ? "buyer" : "seller";
  const isLogin = step.endsWith("-login");

  /* ── Auto-redirect after login success ── */
  useEffect(() => {
    if (!loginDone) return;

    const handleReturnTo = async () => {
      if (buyNow && returnTo.startsWith("/product/")) {
        const productId = returnTo.split("/product/")[1]?.split("?")[0];
        try {
          const pRes = await api.getProduct(productId);
          if (pRes?.product) await addToCart(pRes.product, buyQty);
        } catch { /* ignore */ }
        navigate("/checkout");
      } else {
        navigate(returnTo);
      }
    };

    const t = setTimeout(async () => {
      const r = loginDone.role;
      if (r === "admin") {
        navigate("/admin");
      } else if (r === "seller") {
        const st = loginDone.sellerInfo?.approval_status || "pending";
        navigate(st === "approved" ? "/seller" : "/seller/verification");
      } else {
        // buyer
        if (returnTo) {
          await handleReturnTo();
        } else {
          navigate("/");
        }
      }
    }, 1600);

    return () => clearTimeout(t);
  }, [loginDone]);

  /* ── Submit ── */
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isLogin && form.password !== form.confirmPassword) {
      notify("Passwords do not match.", "error"); return;
    }
    try {
      setLoading(true);
      if (isLogin) {
        /* LOGIN FLOW */
        const res = await api.login({ email: form.email, password: form.password });
        // Store token silently — wrap in try/catch so network errors don't block welcome screen
        try {
          await loginSuccess({ ...res, _silent: true });
        } catch (syncErr) {
          // syncAccountData may fail (e.g. cart API down) — still show welcome screen
          console.warn("syncAccountData failed after login:", syncErr);
        }
        // Show welcome screen, then auto-redirect via useEffect
        setLoginDone({
          name: res.user?.name || res.user?.email || "there",
          role: res.user?.role || "buyer",
          sellerInfo: res.user?.sellerInfo || null,
        });
      } else {
        /* REGISTER FLOW */
        await api.register({
          name: form.name, email: form.email, phone: form.phone,
          password: form.password, address: form.address,
          business_name: form.business_name, business_address: form.business_address,
          product_category: form.product_category, craft_specialty: form.product_category, role,
        });
        // Do NOT auto-login — show success screen instead
        setRegSuccess({ name: form.name, role });
      }
    } catch (err) {
      notify(err.message || "Authentication failed.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    try {
      setLoading(true);
      await api.forgotPassword?.({ email: forgotEmail });
    } catch { /* silent */ }
    notify("If this email exists, a reset link has been sent.");
    setForgotMode(false);
    setLoading(false);
  };

  /* ══ REGISTRATION SUCCESS SCREEN ════════════*/
  if (regSuccess) {
    return (
      <RegSuccessScreen
        regSuccess={regSuccess}
        onLoginNow={() => {
          setRegSuccess(null);
          setStep(regSuccess.role === "seller" ? "seller-login" : "buyer-login");
        }}
      />
    );
  }

  /* ══ LOGIN SUCCESS SCREEN ════════════════════*/
  if (loginDone) {
    return <LoginSuccessScreen loginDone={loginDone} />;
  }

  /* ══ STEP 1: ROLE SELECTION ══════════════════*/
  if (step === "pick") return (
    <div className="st-auth-page">
      <div className="st-auth-bg-orb st-auth-bg-orb-1" />
      <div className="st-auth-bg-orb st-auth-bg-orb-2" />
      <div className="st-auth-container">
        <div style={{ textAlign: "center", marginBottom: 36 }}>
          <Link to="/" style={{ textDecoration: "none" }}>
            <span style={{ fontFamily: "var(--font-serif)", fontSize: "2rem", fontWeight: 700, color: "#54145F" }}>
              She<span style={{ color: "#E83E8C" }}>Trade</span>
            </span>
          </Link>
          {returnTo ? (
            <>
              <h1 style={{ fontSize: "clamp(1.5rem,3vw,2rem)", color: "#35133D", fontFamily: "var(--font-serif)", margin: "10px 0 4px" }}>
                Welcome to SheTrade
              </h1>
              <p style={{ color: "#6b6b6b", fontSize: "0.95rem" }}>
                Discover beautiful products and support women entrepreneurs.
              </p>
              <p style={{ marginTop: 8, fontSize: "0.85rem", color: "#E83E8C", fontWeight: 600 }}>
                Sign in to continue your purchase →
              </p>
            </>
          ) : (
            <>
              <h1 style={{ fontSize: "clamp(1.5rem,3vw,2rem)", color: "#35133D", fontFamily: "var(--font-serif)", margin: "10px 0 4px" }}>
                Welcome Back
              </h1>
              <p style={{ color: "#6b6b6b", fontSize: "0.95rem" }}>Choose how you'd like to continue</p>
            </>
          )}
        </div>

        <div className="st-role-grid">
          {/* BUYER */}
          <div className="st-role-card">
            <div className="st-role-icon" style={{ background: "linear-gradient(135deg,#FCE7F3,#F8C8E8)" }}>
              <ShoppingBag size={32} color="#E83E8C" />
            </div>
            <h2 style={{ color: "#54145F", fontFamily: "var(--font-serif)", fontSize: "1.5rem", margin: "16px 0 6px" }}>Buyer</h2>
            <p style={{ color: "#6b6b6b", fontSize: "0.88rem", marginBottom: 20, lineHeight: 1.55 }}>
              Shop handmade products from women entrepreneurs across India.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button className="st-role-btn-primary" onClick={() => setStep("buyer-login")}>
                Buyer Login <ArrowRight size={15} />
              </button>
              <button className="st-role-btn-outline" onClick={() => setStep("buyer-register")}>
                Create Buyer Account
              </button>
            </div>
          </div>

          {/* SELLER */}
          <div className="st-role-card st-role-card-seller">
            <div className="st-role-icon" style={{ background: "linear-gradient(135deg,#EDD5F5,#D8B4E2)" }}>
              <Store size={32} color="#54145F" />
            </div>
            <h2 style={{ color: "#35133D", fontFamily: "var(--font-serif)", fontSize: "1.5rem", margin: "16px 0 6px" }}>Seller</h2>
            <p style={{ color: "#6b6b6b", fontSize: "0.88rem", marginBottom: 20, lineHeight: 1.55 }}>
              A women entrepreneur? Open your store and sell your creations.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button className="st-role-btn-plum" onClick={() => setStep("seller-login")}>
                Seller Login <ArrowRight size={15} />
              </button>
              <button className="st-role-btn-outline-plum" onClick={() => navigate("/seller/register")}>
                Register as Seller
              </button>
            </div>
          </div>
        </div>

        <p style={{ textAlign: "center", marginTop: 24, fontSize: "0.82rem", color: "#888" }}>
          <Link to="/" style={{ color: "#E83E8C" }}>← Back to Home</Link>
        </p>
      </div>
    </div>
  );

  /* ══ FORGOT PASSWORD ════════════════════════*/
  if (forgotMode) return (
    <div className="st-auth-page">
      <div className="st-auth-container" style={{ maxWidth: 460 }}>
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <h2 style={{ color: "#35133D", fontFamily: "var(--font-serif)", fontSize: "1.8rem" }}>Reset Password</h2>
          <p style={{ color: "#6b6b6b", fontSize: "0.9rem" }}>Enter your email and we'll send a reset link.</p>
        </div>
        <form onSubmit={handleForgot} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Field label="Email Address" type="email" name="email" value={forgotEmail}
            onChange={e => setForgotEmail(e.target.value)} placeholder="your@email.com" />
          <button type="submit" disabled={loading}
            style={{ padding:"13px", background:"linear-gradient(135deg,#E83E8C,#c01c72)", color:"#fff", border:"none",
              borderRadius:28, fontSize:"0.95rem", fontWeight:600, cursor:"pointer" }}>
            {loading ? "Sending…" : "Send Reset Link"}
          </button>
        </form>
        <p style={{ textAlign: "center", marginTop: 18 }}>
          <button onClick={() => setForgotMode(false)}
            style={{ background:"none", border:"none", color:"#E83E8C", cursor:"pointer", fontSize:"0.84rem" }}>
            ← Back to Login
          </button>
        </p>
      </div>
    </div>
  );

  /* ══ AUTH FORM (login or register) ═════════*/
  // Guard: seller-register has its own dedicated page
  if (step === "seller-register") {
    navigate("/seller/register", { replace: true });
    return null;
  }
  const isBuyer   = role === "buyer";
  const accent    = isBuyer ? "#E83E8C" : "#54145F";
  const accentEnd = isBuyer ? "#c01c72" : "#35133D";
  const accentBg  = isBuyer ? "linear-gradient(135deg,#FCE7F3,#F8C8E8)" : "linear-gradient(135deg,#EDD5F5,#D8B4E2)";
  const roleLabel = isBuyer ? "Buyer" : "Seller";
  const toggleStep = isBuyer
    ? (isLogin ? "buyer-register" : "buyer-login")
    : (isLogin ? "seller-register" : "seller-login");

  const catOptions = categories.length
    ? categories.map(c => ({ value: c.category_name, label: c.category_name }))
    : ["Handmade Jewellery","Homemade Food","Natural Beauty","Handmade Bags","Home Decor","Handicrafts"].map(v => ({ value: v, label: v }));

  return (
    <div className="st-auth-page">
      <div className="st-auth-bg-orb st-auth-bg-orb-1" />
      <div className="st-auth-bg-orb st-auth-bg-orb-2" />
      <div className="st-auth-container" style={{ maxWidth: isLogin ? 460 : 580 }}>

        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ width:60, height:60, borderRadius:"50%", background:accentBg,
            display:"flex", alignItems:"center", justifyContent:"center", margin:"0 auto 14px" }}>
            {isBuyer ? <ShoppingBag size={26} color={accent} /> : <Store size={26} color={accent} />}
          </div>
          <h1 style={{ color:"#35133D", fontFamily:"var(--font-serif)", fontSize:"1.9rem", margin:"0 0 4px" }}>
            {roleLabel} {isLogin ? "Login" : "Registration"}
          </h1>
          <p style={{ color:"#6b6b6b", fontSize:"0.9rem" }}>
            {isLogin ? `Welcome back to SheTrade` : `Join SheTrade as a ${roleLabel.toLowerCase()}`}
          </p>
          {returnTo && isLogin && (
            <p style={{ marginTop: 8, fontSize: "0.82rem", color: accent, fontWeight: 600 }}>
              Sign in to continue your purchase →
            </p>
          )}
        </div>

        <form onSubmit={handleSubmit} style={{ display:"flex", flexDirection:"column", gap:14 }}>
          {/* Register-only fields */}
          {!isLogin && (
            <>
              <Field label={isBuyer ? "Full Name" : "Owner Name"} name="name" value={form.name} onChange={ch}
                placeholder={isBuyer ? "Your full name" : "Owner's full name"} />
              {!isBuyer && (
                <Field label="Business Name" name="business_name" value={form.business_name} onChange={ch}
                  placeholder="Your business or brand name" />
              )}
            </>
          )}

          <Field label="Email Address" type="email" name="email" value={form.email} onChange={ch} placeholder="your@email.com" />

          {!isLogin && (
            <Field label="Phone Number" type="tel" name="phone" value={form.phone} onChange={ch}
              placeholder="+91 98765 43210" hint="Used for order updates" />
          )}

          <Field label="Password" type="password" name="password" value={form.password} onChange={ch} placeholder="Create a strong password" />

          {!isLogin && (
            <Field label="Confirm Password" type="password" name="confirmPassword" value={form.confirmPassword} onChange={ch}
              placeholder="Re-enter your password" />
          )}

          {/* Buyer extra */}
          {!isLogin && isBuyer && (
            <Field label="Delivery Address" name="address" value={form.address} onChange={ch}
              placeholder="Street, City, State, PIN" required={false} hint="Optional — you can set this later" />
          )}

          {/* Seller extra */}
          {!isLogin && !isBuyer && (
            <>
              <Select label="Business Category" name="product_category" value={form.product_category} onChange={ch} options={catOptions} />
              <Field label="Business Address" name="business_address" value={form.business_address} onChange={ch} placeholder="Shop / studio address" />
            </>
          )}

          {/* Forgot link */}
          {isLogin && (
            <div style={{ textAlign: "right" }}>
              <button type="button" onClick={() => setForgotMode(true)}
                style={{ background:"none", border:"none", color:accent, cursor:"pointer", fontSize:"0.82rem" }}>
                Forgot Password?
              </button>
            </div>
          )}

          <button type="submit" disabled={loading}
            style={{
              marginTop: 4, padding:"13px 28px",
              background: `linear-gradient(135deg,${accent},${accentEnd})`,
              color:"#fff", border:"none", borderRadius:28, fontSize:"0.95rem", fontWeight:600,
              cursor: loading ? "not-allowed" : "pointer",
              display:"flex", alignItems:"center", justifyContent:"center", gap:8,
              opacity: loading ? 0.75 : 1, transition:"opacity 0.2s",
            }}>
            {loading ? "Please wait…" : (isLogin ? `Sign In as ${roleLabel}` : `Create ${roleLabel} Account`)}
            {!loading && <ArrowRight size={16} />}
          </button>
        </form>

        <div style={{ display:"flex", flexDirection:"column", gap:10, alignItems:"center", marginTop:20 }}>
          <p style={{ fontSize:"0.86rem", color:"#6b6b6b", margin:0 }}>
            {isLogin ? "Don't have an account? " : "Already have an account? "}
            <button
              onClick={() => {
                const next = isBuyer
                  ? (isLogin ? "buyer-register" : "buyer-login")
                  : (isLogin ? null : "seller-login"); // seller register → dedicated page
                if (!isBuyer && isLogin) {
                  navigate("/seller/register");
                } else {
                  setStep(next);
                }
              }}
              style={{ background:"none", border:"none", color:accent, cursor:"pointer", fontWeight:600, fontSize:"0.86rem" }}>
              {isLogin ? "Register here" : "Sign in"}
            </button>
          </p>
          <button onClick={() => setStep("pick")}
            style={{ background:"none", border:"none", color:"#888", cursor:"pointer", fontSize:"0.82rem" }}>
            ← Back to role selection
          </button>
        </div>
      </div>
    </div>
  );
}
