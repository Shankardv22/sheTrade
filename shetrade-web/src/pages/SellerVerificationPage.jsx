import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Clock,
  Mail,
  Phone,
  RotateCcw,
  ShieldCheck,
  Store,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";
import BackButton from "../components/BackButton";

const LIVENESS_CHALLENGES = [
  "Hold your head level, look straight at the camera, and smile naturally",
  "Turn slightly to your left and look back at the lens before capturing",
  "Raise one open hand beside your shoulder and look into the lens",
];

const STATUS_LABELS = {
  pending: "Pending Verification",
  under_review: "Under Admin Review",
  approved: "Approved Seller",
  rejected: "Application Rejected",
  suspended: "Account Suspended",
};

export default function SellerVerificationPage() {
  const { user, categories, notify } = useStore();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);

  const [emailOtp, setEmailOtp] = useState("");
  const [mobileOtp, setMobileOtp] = useState("");
  const [emailNotice, setEmailNotice] = useState("");
  const [mobileNotice, setMobileNotice] = useState("");
  const [busyAction, setBusyAction] = useState("");

  const [bizForm, setBizForm] = useState({
    business_name: "",
    business_address: "",
    business_description: "",
    craft_specialty: "",
    business_experience: "",
    city: "",
    state: "",
    phone: "",
  });

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [livenessChallenge, setLivenessChallenge] = useState(LIVENESS_CHALLENGES[0]);
  const [capturedPreview, setCapturedPreview] = useState("");
  const [capturedBlob, setCapturedBlob] = useState(null);
  const [capturedAtMs, setCapturedAtMs] = useState(0);

  const loadStatus = useCallback(async () => {
    if (!user || !["seller", "admin"].includes(user.role)) return;
    try {
      setLoading(true);
      const res = await api.getVerificationStatus();
      setData(res);
      if (res.sellerProfile) {
        setBizForm({
          business_name: res.sellerProfile.business_name || "",
          business_address: res.sellerProfile.business_address || "",
          business_description: res.sellerProfile.business_description || "",
          craft_specialty:
            res.sellerProfile.craft_specialty ||
            res.sellerProfile.craft_category ||
            "Homemade Chocolates",
          business_experience: res.sellerProfile.business_experience || "",
          city: res.sellerProfile.city || "",
          state: res.sellerProfile.state || "",
          phone: res.sellerProfile.phone || user.phone || "",
        });
      }
    } catch (err) {
      notify(err.message || "Could not load verification status.", "error");
    } finally {
      setLoading(false);
    }
  }, [user, notify]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) loadStatus();
    });
    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [loadStatus]);

  if (!user || !["seller", "admin"].includes(user.role)) {
    return (
      <div className="section">
        <div className="container" style={{ maxWidth: 620 }}>
          <div className="panel" style={{ textAlign: "center", padding: 48 }}>
            <span className="eyebrow">Women Seller Verification</span>
            <h1 className="serif" style={{ fontSize: "2.2rem", margin: "10px 0" }}>
              Sign in to view verification progress
            </h1>
            <p style={{ color: "var(--charcoal-soft)", marginBottom: 24 }}>
              Register as a woman entrepreneur or sign in to your seller account to complete
              verification and track admin review.
            </p>
            <div style={{ display: "flex", gap: 12, justifyContent: "center" }}>
              <Link to="/login" className="btn btn-primary">
                Seller Sign In
              </Link>
              <Link to="/seller/register" className="btn btn-secondary">
                Register as Seller
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const verification = data?.verification;
  const approvalStatus =
    data?.sellerProfile?.approval_status || verification?.verification_status || "pending";

  const handleSendEmailOtp = async () => {
    try {
      setBusyAction("send_email");
      const res = await api.sendEmailOtp();
      setEmailNotice(res.message);
      notify(res.providerConfigured ? "Email OTP sent." : "Email OTP generated (sandbox mode).");
      await loadStatus();
    } catch (err) {
      notify(err.message || "Failed to send email OTP.", "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleVerifyEmailOtp = async (e) => {
    e.preventDefault();
    try {
      setBusyAction("verify_email");
      await api.verifyEmailOtp(emailOtp);
      setEmailOtp("");
      setEmailNotice("");
      notify("Email verified.");
      await loadStatus();
    } catch (err) {
      notify(err.message || "Invalid email OTP.", "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleSendMobileOtp = async () => {
    try {
      setBusyAction("send_mobile");
      const res = await api.sendMobileOtp();
      setMobileNotice(res.message);
      notify(res.providerConfigured ? "Mobile OTP sent." : "Mobile OTP generated (sandbox mode).");
      await loadStatus();
    } catch (err) {
      notify(err.message || "Failed to send mobile OTP.", "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleVerifyMobileOtp = async (e) => {
    e.preventDefault();
    try {
      setBusyAction("verify_mobile");
      await api.verifyMobileOtp(mobileOtp);
      setMobileOtp("");
      setMobileNotice("");
      notify("Mobile number verified.");
      await loadStatus();
    } catch (err) {
      notify(err.message || "Invalid mobile OTP.", "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleSaveBusinessProfile = async (e) => {
    e.preventDefault();
    try {
      setBusyAction("profile");
      await api.submitBusinessProfile(bizForm);
      notify("Business profile updated.");
      await loadStatus();
    } catch (err) {
      notify(err.message || "Could not update business profile.", "error");
    } finally {
      setBusyAction("");
    }
  };

  const stopWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraOpen(false);
  };

  const clearCapturedPreview = () => {
    if (capturedPreview) URL.revokeObjectURL(capturedPreview);
    setCapturedPreview("");
    setCapturedBlob(null);
    setCapturedAtMs(0);
  };

  const startWebcam = async () => {
    setCameraError("");
    clearCapturedPreview();
    const randomChallenge =
      LIVENESS_CHALLENGES[Math.floor(Math.random() * LIVENESS_CHALLENGES.length)];
    setLivenessChallenge(randomChallenge);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(t("camera.unsupported"));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch (err) {
      const name = err?.name || "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setCameraError(t("camera.permissionDenied"));
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setCameraError(t("camera.noCamera"));
      } else if (name === "NotReadableError" || name === "TrackStartError") {
        setCameraError(t("camera.cameraBusy"));
      } else {
        setCameraError(t("camera.noCamera"));
      }
      notify(t("camera.noCamera"), "error");
    }
  };

  const captureLivePreview = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    canvas.getContext("2d").drawImage(videoRef.current, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        stopWebcam();
        setCapturedBlob(blob);
        setCapturedPreview(URL.createObjectURL(blob));
        setCapturedAtMs(Date.now());
      },
      "image/jpeg",
      0.92
    );
  };

  const confirmAndUploadLiveCapture = async () => {
    if (!capturedBlob) return;
    const fd = new FormData();
    fd.append("selfie", capturedBlob, `live-camera-${capturedAtMs}.jpg`);
    fd.append("capture_source", "live_camera");
    fd.append("liveness_challenge", livenessChallenge);
    fd.append("captured_at", String(capturedAtMs));
    try {
      setBusyAction("liveness");
      const res = await api.submitLivenessMedia(fd);
      clearCapturedPreview();
      notify(res.message);
      await loadStatus();
    } catch (err) {
      notify(err.message || "Could not upload live capture.", "error");
    } finally {
      setBusyAction("");
    }
  };

  const handleSubmitApplication = async () => {
    try {
      setBusyAction("submit_app");
      const res = await api.submitSellerApplication();
      notify(res.message);
      await loadStatus();
    } catch (err) {
      notify(err.message || "Could not submit application.", "error");
    } finally {
      setBusyAction("");
    }
  };

  const readyToSubmit =
    verification?.email_verified &&
    verification?.mobile_verified &&
    verification?.profile_submitted;

  return (
    <div className="section">
      <div className="container" style={{ maxWidth: 1080 }}>
        <BackButton fallbackTo="/seller" />
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            flexWrap: "wrap",
            gap: 16,
            marginBottom: 24,
          }}
        >
          <div>
            <span className="eyebrow">{t("verification.eyebrow")}</span>
            <h1 className="serif" style={{ fontSize: "clamp(2rem, 3.8vw, 3.1rem)", marginTop: 6 }}>
              {t("verification.title")}
            </h1>
            <p style={{ color: "var(--charcoal-soft)", maxWidth: 660, marginTop: 6 }}>
              {t("verification.subtitle")}
            </p>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span className={`status-tag ${approvalStatus}`}>
              {STATUS_LABELS[approvalStatus] || approvalStatus}
            </span>
            {approvalStatus === "approved" && (
              <Link to="/seller" className="btn btn-primary btn-sm">
                Open Seller Studio →
              </Link>
            )}
          </div>
        </div>

        {loading ? (
          <div className="panel">Loading verification status...</div>
        ) : (
          <>
            {/* Status Banners */}
            {approvalStatus === "approved" && (
              <div className="notice-banner" style={{ borderLeftColor: "var(--sage)" }}>
                <strong>Studio Approved:</strong> Your seller account is verified and active. You
                can now add products, upload photos, and fulfill customer orders in your{" "}
                <Link to="/seller" style={{ textDecoration: "underline" }}>
                  Seller Studio
                </Link>
                .
              </div>
            )}

            {approvalStatus === "rejected" && (
              <div className="notice-banner" style={{ borderLeftColor: "var(--rose-deep)" }}>
                <strong>Application Rejected:</strong>{" "}
                {verification?.rejection_reason ||
                  data?.sellerProfile?.rejection_reason ||
                  "Please review your studio details and contact support."}
              </div>
            )}

            {verification?.requested_info_note && (
              <div className="notice-banner">
                <strong>Admin Requested Additional Information:</strong>{" "}
                {verification.requested_info_note}
              </div>
            )}

            {/* 5-Step Progress Tracker */}
            <div className="verification-stepper">
              <div className={`step-pill ${verification?.email_verified ? "done" : "current"}`}>
                <span className="eyebrow">Step 1</span>
                <strong>Email OTP</strong>
                <small>{verification?.email_verified ? "Verified" : "Pending"}</small>
              </div>
              <div className={`step-pill ${verification?.mobile_verified ? "done" : ""}`}>
                <span className="eyebrow">Step 2</span>
                <strong>Mobile OTP</strong>
                <small>{verification?.mobile_verified ? "Verified" : "Pending"}</small>
              </div>
              <div className={`step-pill ${verification?.profile_submitted ? "done" : ""}`}>
                <span className="eyebrow">Step 3</span>
                <strong>Business Profile</strong>
                <small>{verification?.profile_submitted ? "Submitted" : "Required"}</small>
              </div>
              <div
                className={`step-pill ${
                  data?.mediaCount > 0 || verification?.liveness_status === "verified" ? "done" : ""
                }`}
              >
                <span className="eyebrow">Step 4</span>
                <strong>Liveness Check</strong>
                <small>
                  {data?.providers?.livenessConfigured
                    ? verification?.liveness_status
                    : data?.mediaCount > 0
                    ? "Manual Review Pending"
                    : "Not Configured / Optional"}
                </small>
              </div>
              <div
                className={`step-pill ${
                  approvalStatus === "approved"
                    ? "done"
                    : verification?.application_submitted
                    ? "current"
                    : ""
                }`}
              >
                <span className="eyebrow">Step 5</span>
                <strong>Admin Review</strong>
                <small>{STATUS_LABELS[approvalStatus] || approvalStatus}</small>
              </div>
            </div>

            <div style={{ display: "grid", gap: 24 }}>
              {/* Step 1 & 2: Email + Mobile OTP */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
                  gap: 24,
                }}
              >
                <div className="panel">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <span className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <Mail size={14} /> 1. Email Verification
                    </span>
                    {verification?.email_verified ? (
                      <span className="status-tag approved">Verified</span>
                    ) : (
                      <span className="status-tag pending">Pending</span>
                    )}
                  </div>
                  <p style={{ fontSize: "0.9rem", color: "var(--charcoal-soft)", marginBottom: 14 }}>
                    Email: <strong>{user.email}</strong>
                  </p>
                  {!verification?.email_verified && (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busyAction === "send_email"}
                        onClick={handleSendEmailOtp}
                        style={{ marginBottom: 12 }}
                      >
                        {busyAction === "send_email" ? "Sending..." : "Send Email OTP"}
                      </button>
                      {emailNotice && (
                        <p style={{ fontSize: "0.8rem", color: "var(--charcoal-soft)", marginBottom: 12 }}>
                          {emailNotice}
                        </p>
                      )}
                      <form onSubmit={handleVerifyEmailOtp} style={{ display: "flex", gap: 8 }}>
                        <input
                          className="input"
                          required
                          pattern="\d{6}"
                          value={emailOtp}
                          onChange={(e) => setEmailOtp(e.target.value)}
                          placeholder="6-digit OTP"
                        />
                        <button
                          type="submit"
                          className="btn btn-primary btn-sm"
                          disabled={busyAction === "verify_email"}
                        >
                          Verify
                        </button>
                      </form>
                    </>
                  )}
                </div>

                <div className="panel">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <span className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <Phone size={14} /> 2. Mobile Verification
                    </span>
                    {verification?.mobile_verified ? (
                      <span className="status-tag approved">Verified</span>
                    ) : (
                      <span className="status-tag pending">Pending</span>
                    )}
                  </div>
                  <p style={{ fontSize: "0.9rem", color: "var(--charcoal-soft)", marginBottom: 14 }}>
                    Mobile: <strong>{bizForm.phone || user.phone || "Not set"}</strong>
                  </p>
                  {!verification?.mobile_verified && (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busyAction === "send_mobile"}
                        onClick={handleSendMobileOtp}
                        style={{ marginBottom: 12 }}
                      >
                        {busyAction === "send_mobile" ? "Sending..." : "Send Mobile OTP"}
                      </button>
                      {mobileNotice && (
                        <p style={{ fontSize: "0.8rem", color: "var(--charcoal-soft)", marginBottom: 12 }}>
                          {mobileNotice}
                        </p>
                      )}
                      <form onSubmit={handleVerifyMobileOtp} style={{ display: "flex", gap: 8 }}>
                        <input
                          className="input"
                          required
                          pattern="\d{6}"
                          value={mobileOtp}
                          onChange={(e) => setMobileOtp(e.target.value)}
                          placeholder="6-digit OTP"
                        />
                        <button
                          type="submit"
                          className="btn btn-primary btn-sm"
                          disabled={busyAction === "verify_mobile"}
                        >
                          Verify
                        </button>
                      </form>
                    </>
                  )}
                </div>
              </div>

              {/* Step 3: Business Profile */}
              <form className="panel" onSubmit={handleSaveBusinessProfile}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                  <span className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <Store size={14} /> 3. Seller Business Profile
                  </span>
                  <span className={`status-tag ${verification?.profile_submitted ? "approved" : "pending"}`}>
                    {verification?.profile_submitted ? "Saved" : "Incomplete"}
                  </span>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                  <div className="field">
                    <label>Business Name</label>
                    <input
                      className="input"
                      required
                      value={bizForm.business_name}
                      onChange={(e) => setBizForm({ ...bizForm, business_name: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Product Category</label>
                    <select
                      className="select"
                      value={bizForm.craft_specialty}
                      onChange={(e) => setBizForm({ ...bizForm, craft_specialty: e.target.value })}
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.category_name}>
                          {c.category_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 14 }}>
                  <div className="field">
                    <label>Business Address</label>
                    <input
                      className="input"
                      required
                      value={bizForm.business_address}
                      onChange={(e) => setBizForm({ ...bizForm, business_address: e.target.value })}
                    />
                  </div>
                  <div className="field">
                    <label>Business Experience (Optional)</label>
                    <input
                      className="input"
                      value={bizForm.business_experience}
                      onChange={(e) =>
                        setBizForm({ ...bizForm, business_experience: e.target.value })
                      }
                      placeholder="e.g., 4 years"
                    />
                  </div>
                </div>

                <div className="field">
                  <label>Business Description</label>
                  <textarea
                    className="textarea"
                    required
                    value={bizForm.business_description}
                    onChange={(e) =>
                      setBizForm({ ...bizForm, business_description: e.target.value })
                    }
                  />
                </div>

                <button
                  type="submit"
                  className="btn btn-secondary btn-sm"
                  disabled={busyAction === "profile"}
                >
                  {busyAction === "profile" ? "Saving..." : "Update Business Profile"}
                </button>
              </form>

              {/* Step 4: Live Camera Verification (No Saved Photo Uploads) */}
              <div className="panel">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                  <span className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <Camera size={14} /> {t("verification.stepLiveness")}
                  </span>
                  <span className="status-tag pending">
                    {data?.providers?.livenessConfigured
                      ? verification?.liveness_status
                      : data?.mediaCount > 0
                      ? t("verification.pendingManual")
                      : t("verification.pendingManual")}
                  </span>
                </div>

                <div className="notice-banner" style={{ marginBottom: 14 }}>
                  <AlertCircle size={15} style={{ verticalAlign: "-2px", marginRight: 6 }} />
                  {t("verification.liveOnlyNote")}{" "}
                  {data?.providers?.livenessConfigured
                    ? `Connected to ${data.providers.livenessProvider}.`
                    : "No automated liveness verification provider is configured. Live captures are stored privately for manual admin review only—never used to infer or verify gender."}
                </div>

                {(cameraOpen || capturedPreview) && (
                  <div
                    style={{
                      background: "var(--beige)",
                      border: "1px solid var(--border)",
                      padding: "10px 14px",
                      marginBottom: 14,
                      fontSize: "0.88rem",
                    }}
                  >
                    <strong>{t("verification.challengeLabel")}</strong> {livenessChallenge}
                  </div>
                )}

                {cameraError && (
                  <div className="notice-banner" style={{ borderLeftColor: "var(--rose-deep)", marginBottom: 14 }}>
                    {cameraError}
                  </div>
                )}

                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
                  {!cameraOpen && !capturedPreview && (
                    <button type="button" className="btn btn-primary btn-sm" onClick={startWebcam}>
                      <Camera size={14} /> {t("verification.startCamera")}
                    </button>
                  )}

                  {cameraOpen && !capturedPreview && (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={captureLivePreview}
                      >
                        <Camera size={14} /> {t("verification.captureSelfie")}
                      </button>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={stopWebcam}>
                        {t("common.cancel")}
                      </button>
                    </>
                  )}

                  {capturedPreview && (
                    <>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={busyAction === "liveness"}
                        onClick={confirmAndUploadLiveCapture}
                      >
                        <CheckCircle2 size={14} /> {busyAction === "liveness" ? "..." : t("verification.submitSelfie")}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busyAction === "liveness"}
                        onClick={startWebcam}
                      >
                        <RotateCcw size={14} /> {t("common.retake")}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={clearCapturedPreview}
                      >
                        {t("common.cancel")}
                      </button>
                    </>
                  )}

                  <span style={{ fontSize: "0.84rem", color: "var(--charcoal-soft)" }}>
                    {data?.mediaCount || 0} private live capture(s) on file
                  </span>
                </div>

                {cameraOpen && !capturedPreview && (
                  <div style={{ marginTop: 16 }}>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      style={{
                        width: 360,
                        maxWidth: "100%",
                        border: "1px solid var(--border)",
                        background: "#000",
                      }}
                    />
                  </div>
                )}

                {capturedPreview && (
                  <div style={{ marginTop: 16 }}>
                    <img
                      src={capturedPreview}
                      alt="Captured live verification preview"
                      style={{
                        width: 360,
                        maxWidth: "100%",
                        border: "1px solid var(--border)",
                      }}
                    />
                  </div>
                )}
              </div>

              {/* Step 5: Final Application Submission */}
              <div className="panel" style={{ background: "var(--beige)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 16 }}>
                  <div>
                    <span className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <ShieldCheck size={14} /> 5. Submit for Admin Review
                    </span>
                    <h2 className="serif" style={{ fontSize: "1.8rem", marginTop: 6 }}>
                      {approvalStatus === "approved"
                        ? "Verification Complete"
                        : verification?.application_submitted && approvalStatus === "under_review"
                        ? "Application is Under Review"
                        : "Ready to submit your studio application?"}
                    </h2>
                    <p style={{ color: "var(--charcoal-soft)", fontSize: "0.9rem", marginTop: 6 }}>
                      {readyToSubmit
                        ? "Email OTP, Mobile OTP, and Business Profile are complete. Submitting updates your status to Under Review and notifies our admin team."
                        : "Complete Email OTP, Mobile OTP, and Business Profile above before submitting."}
                    </p>
                  </div>

                  {approvalStatus !== "approved" && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={!readyToSubmit || busyAction === "submit_app"}
                      onClick={handleSubmitApplication}
                    >
                      {busyAction === "submit_app"
                        ? "Submitting..."
                        : verification?.application_submitted
                        ? "Resubmit Application"
                        : "Submit Application for Review"}
                    </button>
                  )}
                </div>
              </div>

              {/* Verification Timeline */}
              {data?.logs?.length > 0 && (
                <div className="panel">
                  <h3 className="serif" style={{ fontSize: "1.6rem", marginBottom: 14 }}>
                    Verification Activity History
                  </h3>
                  <div style={{ display: "grid", gap: 10 }}>
                    {data.logs.map((log) => (
                      <div
                        key={log.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 12,
                          paddingBottom: 10,
                          borderBottom: "1px solid var(--border)",
                          fontSize: "0.86rem",
                        }}
                      >
                        <div>
                          {log.action.includes("approved") ? (
                            <CheckCircle2 size={14} color="#3f4635" style={{ marginRight: 6, verticalAlign: "-2px" }} />
                          ) : (
                            <Clock size={14} style={{ marginRight: 6, verticalAlign: "-2px" }} />
                          )}
                          <strong>{log.action.replace(/_/g, " ")}</strong> — {log.details}
                        </div>
                        <span style={{ color: "var(--charcoal-soft)", whiteSpace: "nowrap" }}>
                          {new Date(log.created_at).toLocaleString("en-IN")}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
