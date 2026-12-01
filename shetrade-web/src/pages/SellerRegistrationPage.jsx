/**
 * SellerRegistrationPage.jsx
 *
 * Multi-step seller registration with:
 *  Step 1 – Account details + eligibility declaration
 *  Step 2 – Business information
 *  Step 3 – Live camera selfie capture (mandatory)
 *  Step 4 – Review & submit
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, Camera, CheckCircle2, Eye, EyeOff,
  RefreshCw, Shield, Store, XCircle,
} from "lucide-react";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";

/* ─── progress steps ─── */
const STEPS = [
  { id: 1, label: "Account" },
  { id: 2, label: "Business" },
  { id: 3, label: "Verification" },
  { id: 4, label: "Review" },
];

/* ─── reusable field ─── */
function Field({ label, type = "text", name, value, onChange, placeholder, required = true, hint, error }) {
  const [show, setShow] = useState(false);
  const isPass = type === "password";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "#54145F", letterSpacing: "0.04em" }}>
        {label}{required && <span style={{ color: "#E83E8C" }}> *</span>}
      </label>
      <div style={{ position: "relative" }}>
        <input
          name={name} type={isPass ? (show ? "text" : "password") : type}
          value={value} onChange={onChange} placeholder={placeholder} required={required}
          style={{
            width: "100%", padding: isPass ? "11px 42px 11px 14px" : "11px 14px",
            border: `1.5px solid ${error ? "#E83E8C" : "rgba(84,20,95,0.18)"}`,
            borderRadius: 10, fontSize: "0.9rem", outline: "none",
            background: "#FFFAFD", color: "#35133D", boxSizing: "border-box",
          }}
          onFocus={e => (e.target.style.borderColor = "#E83E8C")}
          onBlur={e => (e.target.style.borderColor = error ? "#E83E8C" : "rgba(84,20,95,0.18)")}
        />
        {isPass && (
          <button type="button" onClick={() => setShow(s => !s)}
            style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)",
              background: "none", border: "none", cursor: "pointer", color: "#54145F", display: "flex" }}>
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
      </div>
      {hint  && <span style={{ fontSize: "0.73rem", color: "#888" }}>{hint}</span>}
      {error && <span style={{ fontSize: "0.73rem", color: "#E83E8C" }}>{error}</span>}
    </div>
  );
}

function Textarea({ label, name, value, onChange, placeholder, required = true, rows = 4 }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "#54145F", letterSpacing: "0.04em" }}>
        {label}{required && <span style={{ color: "#E83E8C" }}> *</span>}
      </label>
      <textarea name={name} value={value} onChange={onChange} placeholder={placeholder} rows={rows} required={required}
        style={{ padding: "11px 14px", border: "1.5px solid rgba(84,20,95,0.18)", borderRadius: 10,
          fontSize: "0.9rem", background: "#FFFAFD", color: "#35133D", outline: "none",
          resize: "vertical", fontFamily: "inherit" }}
        onFocus={e => (e.target.style.borderColor = "#E83E8C")}
        onBlur={e => (e.target.style.borderColor = "rgba(84,20,95,0.18)")}
      />
    </div>
  );
}

function Select({ label, name, value, onChange, options, required = true }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "#54145F" }}>
        {label}{required && <span style={{ color: "#E83E8C" }}> *</span>}
      </label>
      <select name={name} value={value} onChange={onChange} required={required}
        style={{ padding: "11px 14px", border: "1.5px solid rgba(84,20,95,0.18)", borderRadius: 10,
          fontSize: "0.9rem", background: "#FFFAFD", color: "#35133D", outline: "none" }}>
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

/* ─── Progress bar ─── */
function ProgressBar({ step }) {
  return (
    <div style={{ marginBottom: 36 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", position: "relative" }}>
        <div style={{
          position: "absolute", top: "50%", left: 0, right: 0, height: 3,
          background: "rgba(84,20,95,0.12)", transform: "translateY(-50%)", zIndex: 0,
        }} />
        <div style={{
          position: "absolute", top: "50%", left: 0, height: 3, zIndex: 0,
          background: "linear-gradient(90deg,#E83E8C,#54145F)",
          transform: "translateY(-50%)",
          width: `${((step - 1) / (STEPS.length - 1)) * 100}%`,
          transition: "width 0.4s ease",
        }} />
        {STEPS.map(s => (
          <div key={s.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, zIndex: 1 }}>
            <div style={{
              width: 36, height: 36, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
              fontWeight: 700, fontSize: "0.9rem",
              background: s.id < step ? "linear-gradient(135deg,#E83E8C,#c01c72)"
                        : s.id === step ? "linear-gradient(135deg,#54145F,#35133D)"
                        : "#fff",
              color: s.id <= step ? "#fff" : "#aaa",
              border: s.id > step ? "2px solid rgba(84,20,95,0.2)" : "none",
              boxShadow: s.id === step ? "0 4px 14px rgba(84,20,95,0.35)" : "none",
              transition: "all 0.3s",
            }}>
              {s.id < step ? <CheckCircle2 size={18} /> : s.id}
            </div>
            <span style={{ fontSize: "0.72rem", fontWeight: 600,
              color: s.id === step ? "#54145F" : s.id < step ? "#E83E8C" : "#aaa" }}>
              {s.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── Camera capture ─── */
function CameraCapture({ onCapture, onError }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const [phase, setPhase] = useState("idle"); // idle | starting | live | captured | error
  const [capturedImg, setCapturedImg] = useState(null);
  const [camError, setCamError] = useState("");
  const [countdown, setCountdown] = useState(null);

  const startCamera = useCallback(async () => {
    setPhase("starting");
    setCamError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setPhase("live");
    } catch (err) {
      const msg =
        err.name === "NotAllowedError"  ? "Camera permission denied. Please allow camera access in your browser settings and try again." :
        err.name === "NotFoundError"    ? "No camera found on this device." :
        err.name === "NotReadableError" ? "Camera is in use by another application." :
        "Could not access camera: " + err.message;
      setCamError(msg);
      setPhase("error");
      onError?.(msg);
    }
  }, [onError]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const capture = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const v = videoRef.current;
    const c = canvasRef.current;
    c.width  = v.videoWidth  || 640;
    c.height = v.videoHeight || 480;
    c.getContext("2d").drawImage(v, 0, 0);
    const dataUrl = c.toDataURL("image/jpeg", 0.9);
    stopCamera();
    setCapturedImg(dataUrl);
    setPhase("captured");
    // Convert to blob and pass to parent
    c.toBlob(blob => { onCapture(blob, dataUrl); }, "image/jpeg", 0.9);
  };

  const retake = () => {
    setCapturedImg(null);
    setPhase("idle");
    onCapture(null, null);
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
      {/* Frame */}
      <div style={{
        position: "relative", width: "100%", maxWidth: 480, aspectRatio: "4/3",
        borderRadius: 20, overflow: "hidden",
        background: "#1a0a1f",
        border: phase === "live" ? "3px solid #E83E8C" : "3px solid rgba(84,20,95,0.25)",
        boxShadow: phase === "live" ? "0 0 0 4px rgba(232,62,140,0.2)" : "none",
        transition: "border-color 0.3s, box-shadow 0.3s",
      }}>
        {/* Live video */}
        <video ref={videoRef} autoPlay playsInline muted
          style={{ width: "100%", height: "100%", objectFit: "cover",
            display: phase === "live" ? "block" : "none" }} />

        {/* Captured image */}
        {phase === "captured" && capturedImg && (
          <img src={capturedImg} alt="Captured selfie"
            style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        )}

        {/* Idle / starting / error overlay */}
        {(phase === "idle" || phase === "starting" || phase === "error") && (
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center", padding: 24, gap: 16, textAlign: "center" }}>
            {phase === "error" ? (
              <>
                <XCircle size={48} color="#E83E8C" />
                <p style={{ color: "#fce7f3", fontSize: "0.9rem", lineHeight: 1.5 }}>{camError}</p>
                <button onClick={startCamera}
                  style={{ padding: "10px 22px", background: "#E83E8C", color: "#fff",
                    border: "none", borderRadius: 20, cursor: "pointer", fontWeight: 600 }}>
                  Try Again
                </button>
              </>
            ) : phase === "starting" ? (
              <>
                <div className="st-spinner" style={{ borderColor: "rgba(255,255,255,0.2)", borderTopColor: "#E83E8C" }} />
                <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.9rem" }}>Starting camera…</p>
              </>
            ) : (
              <>
                <Camera size={52} color="rgba(232,62,140,0.6)" />
                <p style={{ color: "rgba(255,255,255,0.7)", fontSize: "0.9rem", lineHeight: 1.5 }}>
                  Camera preview will appear here
                </p>
              </>
            )}
          </div>
        )}

        {/* Face guide overlay on live */}
        {phase === "live" && (
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}>
            <div style={{
              width: "55%", aspectRatio: "3/4", borderRadius: "50% 50% 50% 50% / 55% 55% 45% 45%",
              border: "2.5px dashed rgba(232,62,140,0.7)",
              boxShadow: "0 0 0 9999px rgba(0,0,0,0.35)",
            }} />
          </div>
        )}

        {/* LIVE badge */}
        {phase === "live" && (
          <div style={{ position: "absolute", top: 12, left: 12, background: "#E83E8C",
            color: "#fff", fontSize: "0.72rem", fontWeight: 700, letterSpacing: "0.08em",
            padding: "4px 10px", borderRadius: 20, display: "flex", alignItems: "center", gap: 5 }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#fff",
              animation: "st-pulse-ring 1s ease-in-out infinite" }} />
            LIVE
          </div>
        )}

        {/* Captured badge */}
        {phase === "captured" && (
          <div style={{ position: "absolute", top: 12, left: 12, background: "#16a34a",
            color: "#fff", fontSize: "0.72rem", fontWeight: 700,
            padding: "4px 10px", borderRadius: 20 }}>
            ✓ Captured
          </div>
        )}
      </div>

      {/* Hidden canvas for capture */}
      <canvas ref={canvasRef} style={{ display: "none" }} />

      {/* Instructions */}
      {phase === "live" && (
        <div style={{ background: "linear-gradient(135deg,#FCE7F3,#EDD5F5)",
          borderRadius: 12, padding: "12px 20px", textAlign: "center", maxWidth: 400 }}>
          <p style={{ color: "#54145F", fontSize: "0.88rem", fontWeight: 600, margin: 0 }}>
            📸 Position your face clearly inside the oval frame
          </p>
          <p style={{ color: "#6b6b6b", fontSize: "0.8rem", margin: "4px 0 0" }}>
            Ensure good lighting · Look directly at the camera
          </p>
        </div>
      )}

      {/* Captured info */}
      {phase === "captured" && (
        <div style={{ background: "linear-gradient(135deg,#d1fae5,#a7f3d0)",
          borderRadius: 12, padding: "12px 20px", textAlign: "center", maxWidth: 400 }}>
          <p style={{ color: "#065f46", fontSize: "0.88rem", fontWeight: 600, margin: 0 }}>
            ✅ Photo captured successfully
          </p>
          <p style={{ color: "#064e3b", fontSize: "0.8rem", margin: "4px 0 0" }}>
            This photo will be used for manual verification by our team
          </p>
        </div>
      )}

      {/* Controls */}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", justifyContent: "center" }}>
        {phase === "idle" && (
          <button onClick={startCamera}
            style={{ padding: "12px 28px", background: "linear-gradient(135deg,#54145F,#35133D)",
              color: "#fff", border: "none", borderRadius: 28, fontWeight: 700, cursor: "pointer",
              display: "flex", alignItems: "center", gap: 8 }}>
            <Camera size={18} /> Open Camera
          </button>
        )}
        {phase === "live" && (
          <button onClick={capture}
            style={{ padding: "13px 32px", background: "linear-gradient(135deg,#E83E8C,#c01c72)",
              color: "#fff", border: "none", borderRadius: 28, fontWeight: 700, cursor: "pointer",
              display: "flex", alignItems: "center", gap: 8,
              boxShadow: "0 6px 20px rgba(232,62,140,0.4)" }}>
            <Camera size={18} /> Capture Photo
          </button>
        )}
        {phase === "captured" && (
          <button onClick={retake}
            style={{ padding: "11px 24px", background: "transparent",
              color: "#54145F", border: "2px solid #54145F", borderRadius: 28,
              fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 8 }}>
            <RefreshCw size={16} /> Retake Photo
          </button>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   MAIN PAGE
═══════════════════════════════════════════*/
export default function SellerRegistrationPage() {
  const navigate = useNavigate();
  const { categories, notify } = useStore();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);

  /* Captured selfie blob + preview */
  const [selfieBlob, setSelfieBlob] = useState(null);
  const [selfiePreview, setSelfiePreview] = useState(null);

  const catOptions = categories.length
    ? categories.map(c => ({ value: c.category_name, label: c.category_name }))
    : ["Handmade Jewellery","Homemade Food","Natural Beauty","Handmade Bags","Home Decor","Handicrafts"].map(v => ({ value: v, label: v }));

  const [form, setForm] = useState({
    // Step 1 — Account
    name: "", email: "", phone: "", password: "", confirmPassword: "",
    eligibilityConfirmed: false,
    // Step 2 — Business
    business_name: "", product_category: catOptions[0]?.value || "Handmade Jewellery",
    business_description: "", business_address: "", city: "", state: "", business_experience: "",
  });

  const ch = e => setForm(f => ({
    ...f,
    [e.target.name]: e.target.type === "checkbox" ? e.target.checked : e.target.value,
  }));

  /* ── Validation ── */
  const validateStep1 = () => {
    if (!form.name.trim()) { notify("Full name is required.", "error"); return false; }
    if (!form.email.trim()) { notify("Email address is required.", "error"); return false; }
    if (!form.phone.trim()) { notify("Mobile number is required.", "error"); return false; }
    if (form.password.length < 8) { notify("Password must be at least 8 characters.", "error"); return false; }
    if (form.password !== form.confirmPassword) { notify("Passwords do not match.", "error"); return false; }
    if (!form.eligibilityConfirmed) { notify("Please confirm the eligibility declaration to continue.", "error"); return false; }
    return true;
  };

  const validateStep2 = () => {
    if (!form.business_name.trim()) { notify("Business name is required.", "error"); return false; }
    if (!form.business_description.trim()) { notify("Business description is required.", "error"); return false; }
    if (!form.business_address.trim()) { notify("Business address is required.", "error"); return false; }
    return true;
  };

  const validateStep3 = () => {
    if (!selfieBlob) { notify("A live camera photo is required before submitting.", "error"); return false; }
    return true;
  };

  const next = () => {
    if (step === 1 && !validateStep1()) return;
    if (step === 2 && !validateStep2()) return;
    if (step === 3 && !validateStep3()) return;
    setStep(s => s + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const back = () => { setStep(s => s - 1); window.scrollTo({ top: 0, behavior: "smooth" }); };

  /* ── Submit ── */
  const handleSubmit = async () => {
    if (!selfieBlob) { notify("Camera verification photo is required.", "error"); return; }
    try {
      setLoading(true);

      // Step A: Register account
      const registerRes = await api.register({
        name: form.name, email: form.email,
        phone: form.phone.replace(/\D/g, ""),
        password: form.password,
        role: "seller",
        business_name: form.business_name,
        business_description: form.business_description,
        business_address: form.business_address,
        city: form.city, state: form.state,
        product_category: form.product_category,
        craft_specialty: form.product_category,
        business_experience: form.business_experience,
        eligibility_confirmed: true,
      });

      // Step B: Upload selfie (need token from register)
      const sellerToken = registerRes.token;
      const fd = new FormData();
      fd.append("selfie", selfieBlob, "verification-selfie.jpg");
      fd.append("capture_source", "live_camera");
      fd.append("captured_at", Date.now().toString());
      fd.append("liveness_provider", "none");
      fd.append("notes", "Live camera selfie captured during registration. Awaiting manual review.");

      await fetch("http://localhost:5001/api/verification/registration-selfie", {
        method: "POST",
        headers: { Authorization: `Bearer ${sellerToken}` },
        body: fd,
      });

      notify("Application submitted! Our team will review your profile within 1–2 business days.");
      setTimeout(() => navigate("/auth"), 1800);
    } catch (err) {
      notify(err.message || "Registration failed. Please try again.", "error");
    } finally {
      setLoading(false);
    }
  };

  /* ── Render step content ── */
  const renderStep = () => {
    switch (step) {
      case 1: return (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Field label="Full Name" name="name" value={form.name} onChange={ch} placeholder="Your full legal name" />
          <Field label="Email Address" type="email" name="email" value={form.email} onChange={ch} placeholder="your@email.com" />
          <Field label="Mobile Number" type="tel" name="phone" value={form.phone} onChange={ch}
            placeholder="10-digit mobile number" hint="Used for OTP verification and order updates" />
          <Field label="Password" type="password" name="password" value={form.password} onChange={ch}
            placeholder="Minimum 8 characters" />
          <Field label="Confirm Password" type="password" name="confirmPassword" value={form.confirmPassword}
            onChange={ch} placeholder="Re-enter your password" />

          {/* Eligibility Declaration */}
          <div style={{
            background: "linear-gradient(135deg,#FCE7F3,#EDD5F5)",
            border: "2px solid rgba(232,62,140,0.3)", borderRadius: 16, padding: "20px 24px", marginTop: 8,
          }}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 14 }}>
              <Shield size={22} color="#54145F" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <h4 style={{ color: "#35133D", fontWeight: 700, margin: "0 0 4px", fontSize: "0.95rem" }}>
                  Seller Eligibility Declaration
                </h4>
                <p style={{ color: "#6b6b6b", fontSize: "0.84rem", margin: 0, lineHeight: 1.5 }}>
                  SheTrade is a platform dedicated exclusively to women entrepreneurs.
                  Please read and confirm the declaration below.
                </p>
              </div>
            </div>
            <label style={{ display: "flex", gap: 12, cursor: "pointer", alignItems: "flex-start" }}>
              <input type="checkbox" name="eligibilityConfirmed" checked={form.eligibilityConfirmed}
                onChange={ch} required
                style={{ width: 18, height: 18, flexShrink: 0, marginTop: 3, accentColor: "#E83E8C" }} />
              <span style={{ color: "#35133D", fontSize: "0.88rem", lineHeight: 1.6, fontWeight: 500 }}>
                I confirm that <strong>I am a woman</strong> and that all information provided in this
                seller application is genuine and accurate. I understand that providing false information
                may result in my application being rejected or my account being suspended.
              </span>
            </label>
          </div>
        </div>
      );

      case 2: return (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <Field label="Business / Brand Name" name="business_name" value={form.business_name} onChange={ch}
            placeholder="Your brand or business name" />
          <Select label="Product Category" name="product_category" value={form.product_category}
            onChange={ch} options={catOptions} />
          <Textarea label="Business Description" name="business_description" value={form.business_description}
            onChange={ch} placeholder="Tell us about your products, craft, and your story as a maker…" rows={4} />
          <Field label="Business / Studio Address" name="business_address" value={form.business_address}
            onChange={ch} placeholder="Street, Area, City, State, PIN" />
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <Field label="City" name="city" value={form.city} onChange={ch} placeholder="City" required={false} />
            <Field label="State" name="state" value={form.state} onChange={ch} placeholder="State" required={false} />
          </div>
          <Field label="Years in Business" name="business_experience" value={form.business_experience}
            onChange={ch} placeholder="e.g. 2 years, Just starting out" required={false}
            hint="Optional — helps our team understand your background" />
        </div>
      );

      case 3: return (
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ background: "linear-gradient(135deg,#54145F,#35133D)",
            borderRadius: 16, padding: "20px 24px", color: "#fff" }}>
            <h4 style={{ margin: "0 0 10px", display: "flex", alignItems: "center", gap: 8 }}>
              <Camera size={20} color="#E83E8C" /> Why we need a live photo
            </h4>
            <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.75, fontSize: "0.88rem", color: "rgba(255,255,255,0.85)" }}>
              <li>To verify that a real person is registering (not a bot or automated system)</li>
              <li>To flag duplicate accounts and prevent fraud</li>
              <li>Your photo will be <strong style={{ color: "#fce7f3" }}>reviewed by our admin team manually</strong></li>
              <li>We <strong style={{ color: "#fce7f3" }}>do not</strong> use facial recognition to judge gender</li>
              <li>Gallery upload or static images are <strong style={{ color: "#fce7f3" }}>not accepted</strong></li>
            </ul>
          </div>

          <CameraCapture
            onCapture={(blob, preview) => { setSelfieBlob(blob); setSelfiePreview(preview); }}
            onError={msg => console.warn("Camera error:", msg)}
          />
        </div>
      );

      case 4: return (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {/* Summary cards */}
          {[
            {
              title: "Account Details",
              items: [
                { label: "Name",   value: form.name },
                { label: "Email",  value: form.email },
                { label: "Phone",  value: form.phone },
                { label: "Eligibility", value: "✅ Confirmed" },
              ],
            },
            {
              title: "Business Details",
              items: [
                { label: "Business Name", value: form.business_name },
                { label: "Category",      value: form.product_category },
                { label: "Address",       value: form.business_address },
                { label: "Description",   value: form.business_description },
              ],
            },
          ].map(section => (
            <div key={section.title} style={{ background: "#FFFAFD",
              border: "1.5px solid rgba(84,20,95,0.12)", borderRadius: 14, padding: "18px 20px" }}>
              <h4 style={{ color: "#54145F", margin: "0 0 12px", fontSize: "0.95rem", fontWeight: 700 }}>
                {section.title}
              </h4>
              {section.items.map(it => (
                <div key={it.label} style={{ display: "flex", justifyContent: "space-between",
                  padding: "7px 0", borderBottom: "1px solid rgba(84,20,95,0.07)", fontSize: "0.87rem" }}>
                  <span style={{ color: "#888", fontWeight: 500 }}>{it.label}</span>
                  <span style={{ color: "#35133D", fontWeight: 600, maxWidth: "60%", textAlign: "right",
                    wordBreak: "break-word" }}>{it.value || "—"}</span>
                </div>
              ))}
            </div>
          ))}

          {/* Selfie preview */}
          <div style={{ background: "#FFFAFD", border: "1.5px solid rgba(84,20,95,0.12)", borderRadius: 14, padding: "18px 20px" }}>
            <h4 style={{ color: "#54145F", margin: "0 0 12px", fontSize: "0.95rem", fontWeight: 700 }}>
              Verification Photo
            </h4>
            {selfiePreview ? (
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <img src={selfiePreview} alt="Verification selfie"
                  style={{ width: 90, height: 90, borderRadius: 12, objectFit: "cover",
                    border: "2px solid #E83E8C" }} />
                <div>
                  <p style={{ color: "#16a34a", fontWeight: 600, margin: "0 0 4px", fontSize: "0.88rem" }}>
                    ✅ Live photo captured
                  </p>
                  <p style={{ color: "#6b6b6b", fontSize: "0.8rem", margin: 0 }}>
                    Will be reviewed manually by our team
                  </p>
                </div>
              </div>
            ) : (
              <p style={{ color: "#E83E8C", fontSize: "0.88rem" }}>⚠️ No verification photo — please go back to Step 3</p>
            )}
          </div>

          {/* Final declaration */}
          <div style={{ background: "linear-gradient(135deg,#FCE7F3,#EDD5F5)",
            borderRadius: 14, padding: "18px 20px" }}>
            <p style={{ color: "#35133D", fontSize: "0.88rem", fontWeight: 500, margin: 0, lineHeight: 1.65 }}>
              By submitting, you confirm that all information is accurate and that you agree to SheTrade's
              seller terms. Your application will be reviewed by our team within <strong>1–2 business days</strong>.
            </p>
          </div>
        </div>
      );

      default: return null;
    }
  };

  const stepTitles = [
    "Create Your Account",
    "Business Information",
    "Live Verification Photo",
    "Review & Submit",
  ];
  const stepSubtitles = [
    "Start your seller journey on SheTrade",
    "Tell us about your business",
    "Mandatory live camera capture — no uploads allowed",
    "Review your application before submitting",
  ];

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(135deg,#FFFAFD 0%,#FCE7F3 50%,#EDD5F5 100%)",
      padding: "60px 20px",
    }}>
      {/* Background orbs */}
      <div style={{ position: "fixed", top: "-20%", left: "-15%", width: 600, height: 600,
        borderRadius: "50%", background: "radial-gradient(circle,rgba(232,62,140,0.08),transparent 70%)",
        pointerEvents: "none", zIndex: 0 }} />
      <div style={{ position: "fixed", bottom: "-20%", right: "-15%", width: 500, height: 500,
        borderRadius: "50%", background: "radial-gradient(circle,rgba(84,20,95,0.07),transparent 70%)",
        pointerEvents: "none", zIndex: 0 }} />

      <div style={{ maxWidth: 600, margin: "0 auto", position: "relative", zIndex: 1 }}>

        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 8 }}>
            <div style={{ width: 48, height: 48, borderRadius: "50%",
              background: "linear-gradient(135deg,#EDD5F5,#D8B4E2)",
              display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Store size={24} color="#54145F" />
            </div>
            <span style={{ fontFamily: "var(--font-serif)", fontSize: "1.6rem", fontWeight: 700, color: "#54145F" }}>
              She<span style={{ color: "#E83E8C" }}>Trade</span>
            </span>
          </div>
          <h1 style={{ fontFamily: "var(--font-serif)", color: "#35133D",
            fontSize: "clamp(1.6rem,3.5vw,2rem)", margin: "0 0 6px" }}>
            {stepTitles[step - 1]}
          </h1>
          <p style={{ color: "#6b6b6b", fontSize: "0.9rem", margin: 0 }}>{stepSubtitles[step - 1]}</p>
        </div>

        {/* Card */}
        <div style={{
          background: "#fff", borderRadius: 24, padding: "36px 36px 28px",
          boxShadow: "0 8px 48px rgba(84,20,95,0.12)",
        }}>
          <ProgressBar step={step} />
          {renderStep()}

          {/* Navigation */}
          <div style={{ display: "flex", justifyContent: "space-between", marginTop: 28, gap: 12 }}>
            {step > 1 ? (
              <button onClick={back}
                style={{ padding: "12px 24px", border: "2px solid rgba(84,20,95,0.2)",
                  background: "transparent", borderRadius: 28, cursor: "pointer",
                  color: "#54145F", fontWeight: 600,
                  display: "flex", alignItems: "center", gap: 7 }}>
                <ArrowLeft size={16} /> Back
              </button>
            ) : (
              <button onClick={() => navigate("/auth")}
                style={{ padding: "12px 24px", border: "none", background: "transparent",
                  cursor: "pointer", color: "#888", fontWeight: 600,
                  display: "flex", alignItems: "center", gap: 7 }}>
                <ArrowLeft size={16} /> Cancel
              </button>
            )}

            {step < 4 ? (
              <button onClick={next}
                style={{ padding: "12px 28px",
                  background: "linear-gradient(135deg,#54145F,#35133D)",
                  color: "#fff", border: "none", borderRadius: 28,
                  cursor: "pointer", fontWeight: 700,
                  display: "flex", alignItems: "center", gap: 8,
                  boxShadow: "0 6px 20px rgba(84,20,95,0.3)" }}>
                Continue <ArrowRight size={16} />
              </button>
            ) : (
              <button onClick={handleSubmit} disabled={loading || !selfieBlob}
                style={{ padding: "12px 28px",
                  background: !selfieBlob ? "#ddd" : "linear-gradient(135deg,#E83E8C,#c01c72)",
                  color: !selfieBlob ? "#999" : "#fff",
                  border: "none", borderRadius: 28,
                  cursor: loading || !selfieBlob ? "not-allowed" : "pointer",
                  fontWeight: 700, display: "flex", alignItems: "center", gap: 8,
                  boxShadow: selfieBlob ? "0 6px 20px rgba(232,62,140,0.35)" : "none",
                  opacity: loading ? 0.75 : 1 }}>
                {loading ? (
                  <><div className="st-spinner" style={{ width: 16, height: 16, borderTopColor: "#fff" }} /> Submitting…</>
                ) : (
                  <><CheckCircle2 size={16} /> Submit Application</>
                )}
              </button>
            )}
          </div>
        </div>

        <p style={{ textAlign: "center", marginTop: 20, fontSize: "0.82rem", color: "#888" }}>
          Already have an account?{" "}
          <button onClick={() => navigate("/auth")}
            style={{ background: "none", border: "none", color: "#E83E8C", cursor: "pointer", fontWeight: 600 }}>
            Sign In
          </button>
        </p>
      </div>
    </div>
  );
}
