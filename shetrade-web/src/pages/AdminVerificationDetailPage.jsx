import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Mail,
  Phone,
  RefreshCw,
  ShieldAlert,
  Store,
  XCircle,
} from "lucide-react";
import { api } from "../services/api";
import { useStore } from "../hooks/useStore";
import BackButton from "../components/BackButton";

export default function AdminVerificationDetailPage() {
  const { sellerId } = useParams();
  const { user, notify } = useStore();

  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [mediaUrls, setMediaUrls] = useState([]);
  const [reason, setReason] = useState("");
  const [infoNote, setInfoNote] = useState("");
  const [busy, setBusy] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!user || user.role !== "admin") return;
    try {
      setLoading(true);
      const res = await api.getAdminVerificationDetail(sellerId);
      setDetail(res);

      if (res.media?.length) {
        const loaded = await Promise.all(
          res.media.map(async (m) => {
            try {
              const blobUrl = await api.fetchAdminVerificationMediaBlob(sellerId, m.id);
              return { ...m, blobUrl };
            } catch {
              return { ...m, blobUrl: null };
            }
          })
        );
        setMediaUrls(loaded);
      } else {
        setMediaUrls([]);
      }
    } catch (err) {
      notify(err.message || "Could not load application details.", "error");
    } finally {
      setLoading(false);
    }
  }, [sellerId, user, notify]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) loadDetail();
    });
    return () => {
      cancelled = true;
    };
  }, [loadDetail]);

  if (!user || user.role !== "admin") {
    return (
      <div className="section">
        <div className="container" style={{ maxWidth: 560 }}>
          <div className="panel" style={{ textAlign: "center", padding: 48 }}>
            <h1 className="serif" style={{ fontSize: "2rem" }}>Administrator Access Required</h1>
            <Link to="/login" className="btn btn-primary" style={{ marginTop: 18 }}>
              Admin Sign In
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleDecision = async (decision) => {
    if (decision === "reject" && !reason.trim()) {
      notify("Please enter a rejection reason.", "error");
      return;
    }
    if (decision === "request_info" && !infoNote.trim()) {
      notify("Please enter what additional info is required.", "error");
      return;
    }

    try {
      setBusy(true);
      const res = await api.adminVerificationDecision(sellerId, {
        decision,
        reason: reason.trim(),
        note: infoNote.trim(),
      });
      notify(res.message);
      setReason("");
      setInfoNote("");
      await loadDetail();
    } catch (err) {
      notify(err.message || "Action failed.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleReassess = async () => {
    try {
      setBusy(true);
      await api.reassessSellerRisk(sellerId);
      notify("Fraud risk assessment refreshed.");
      await loadDetail();
    } catch (err) {
      notify(err.message || "Reassessment failed.", "error");
    } finally {
      setBusy(false);
    }
  };

  const app = detail?.application;

  return (
    <div className="section">
      <div className="container" style={{ maxWidth: 1120 }}>
        <BackButton fallbackTo="/admin" />

        {loading || !app ? (
          <div className="panel">Loading seller application...</div>
        ) : (
          <div style={{ display: "grid", gap: 24 }}>
            {/* Header Summary */}
            <div className="panel" style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 16, alignItems: "center" }}>
              <div>
                <span className="eyebrow">Seller Application #{app.seller_id}</span>
                <h1 className="serif" style={{ fontSize: "2.4rem", margin: "6px 0" }}>
                  {app.business_name || app.name}
                </h1>
                <p style={{ color: "var(--charcoal-soft)", margin: 0 }}>
                  Applicant: <strong>{app.name}</strong> · {app.email} · {app.user_phone || "No mobile"}
                </p>
              </div>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <span className={`status-tag ${app.approval_status}`}>
                  {app.approval_status.replace("_", " ")}
                </span>
                <span className={`status-tag ${app.risk_level}`}>
                  {app.risk_level} risk ({app.risk_score}/100)
                </span>
              </div>
            </div>

            <div className="two-col-layout">
              {/* Left Column: Business Info, Verification Checks & Risk Breakdown */}
              <div style={{ display: "grid", gap: 24 }}>
                <div className="panel">
                  <span className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <Store size={14} /> Business Profile
                  </span>
                  <div style={{ display: "grid", gap: 10, marginTop: 14, fontSize: "0.94rem" }}>
                    <div><strong>Studio Name:</strong> {app.business_name}</div>
                    <div><strong>Product Category:</strong> {app.craft_specialty || "—"}</div>
                    <div><strong>Experience:</strong> {app.business_experience || "Not specified"}</div>
                    <div><strong>Address:</strong> {app.business_address || "—"}</div>
                    <div>
                      <strong>Description:</strong>
                      <p style={{ color: "var(--charcoal-soft)", margin: "4px 0 0" }}>
                        {app.business_description || "—"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Verification Steps */}
                <div className="panel">
                  <span className="eyebrow">Verification Checklist</span>
                  <div style={{ display: "grid", gap: 12, marginTop: 14, fontSize: "0.9rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span><Mail size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} /> Email OTP</span>
                      <span className={`status-tag ${app.email_verified ? "approved" : "pending"}`}>
                        {app.email_verified ? "Verified" : `Pending (${app.email_otp_attempts || 0} failed)`}
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span><Phone size={14} style={{ verticalAlign: "-2px", marginRight: 6 }} /> Mobile OTP</span>
                      <span className={`status-tag ${app.mobile_verified ? "approved" : "pending"}`}>
                        {app.mobile_verified ? "Verified" : `Pending (${app.mobile_otp_attempts || 0} failed)`}
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span>Studio Profile Submitted</span>
                      <span className={`status-tag ${app.profile_submitted ? "approved" : "pending"}`}>
                        {app.profile_submitted ? "Yes" : "No"}
                      </span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span>Liveness / Live Selfie</span>
                      <span className="status-tag pending">{app.liveness_status.replace(/_/g, " ")}</span>
                    </div>
                  </div>

                  {mediaUrls.length > 0 && (
                    <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
                      <span className="eyebrow" style={{ marginBottom: 8 }}>
                        Private Live Camera Captures (Manual Review Only)
                      </span>
                      <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                        {mediaUrls.map((m) => (
                          <div key={m.id} style={{ display: "grid", gap: 6, maxWidth: 165 }}>
                            {m.blobUrl ? (
                              <img
                                src={m.blobUrl}
                                alt="Private verification capture"
                                style={{
                                  width: 150,
                                  height: 150,
                                  objectFit: "cover",
                                  border: "1px solid var(--border)",
                                }}
                              />
                            ) : (
                              <div className="panel">Unavailable</div>
                            )}
                            {m.liveness_challenge && (
                              <span style={{ fontSize: "0.75rem", color: "var(--charcoal-soft)" }}>
                                Cue: {m.liveness_challenge}
                              </span>
                            )}
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              disabled={busy}
                              onClick={async () => {
                                if (!window.confirm("Delete this private verification capture?")) return;
                                try {
                                  setBusy(true);
                                  await api.deleteAdminVerificationMedia(sellerId, m.id);
                                  notify("Private verification capture deleted.");
                                  await loadDetail();
                                } catch (err) {
                                  notify(err.message || "Delete failed.", "error");
                                } finally {
                                  setBusy(false);
                                }
                              }}
                            >
                              Delete Media
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* AI Fraud Risk Assessment */}
                <div className="panel" style={{ background: "var(--beige)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                    <span className="eyebrow" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                      <ShieldAlert size={14} /> AI Fraud Risk Analysis
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busy}
                      onClick={handleReassess}
                    >
                      <RefreshCw size={13} /> Re-run Check
                    </button>
                  </div>

                  <p style={{ fontSize: "0.86rem", color: "var(--charcoal-soft)", marginBottom: 14 }}>
                    Score: <strong>{app.risk_score}/100 ({app.risk_level.toUpperCase()} RISK)</strong>.
                    Risk flags assist human review only—accounts are never automatically rejected and
                    risk detection never infers gender.
                  </p>

                  <div style={{ display: "grid", gap: 8 }}>
                    {(app.risk_signals || []).map((sig, i) => (
                      <div
                        key={i}
                        className="panel"
                        style={{ padding: "12px 14px", display: "flex", justifyContent: "space-between", gap: 10 }}
                      >
                        <div style={{ fontSize: "0.88rem" }}>
                          <AlertTriangle
                            size={14}
                            color={sig.severity === "high" ? "#985f5b" : "#89917B"}
                            style={{ verticalAlign: "-2px", marginRight: 6 }}
                          />
                          {sig.message}
                        </div>
                        <span className={`status-tag ${sig.severity}`}>+{sig.points || 0}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Column: Admin Review Actions & Audit Logs */}
              <div style={{ display: "grid", gap: 24 }}>
                <div className="panel">
                  <h2 className="serif" style={{ fontSize: "1.8rem", marginBottom: 16 }}>
                    Admin Decision
                  </h2>

                  <div style={{ display: "grid", gap: 10, marginBottom: 22 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-full"
                      disabled={busy}
                      onClick={() => handleDecision("approve")}
                    >
                      <CheckCircle2 size={15} /> Approve Seller Studio
                    </button>

                    {app.approval_status === "suspended" && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-full"
                        disabled={busy}
                        onClick={() => handleDecision("reactivate")}
                      >
                        Reactivate Seller Account
                      </button>
                    )}
                  </div>

                  <div className="field">
                    <label>Request Additional Information</label>
                    <textarea
                      className="textarea"
                      value={infoNote}
                      onChange={(e) => setInfoNote(e.target.value)}
                      placeholder="Specify missing studio details or clarification needed..."
                    />
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busy}
                      onClick={() => handleDecision("request_info")}
                      style={{ marginTop: 8 }}
                    >
                      Send Info Request
                    </button>
                  </div>

                  <hr style={{ border: "none", borderTop: "1px solid var(--border)", margin: "20px 0" }} />

                  <div className="field">
                    <label>Reject or Suspend Reason</label>
                    <textarea
                      className="textarea"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="Provide clear audit reason for rejection or suspension..."
                    />
                    <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
                      <button
                        type="button"
                        className="btn btn-rose btn-sm"
                        style={{ flex: 1 }}
                        disabled={busy}
                        onClick={() => handleDecision("reject")}
                      >
                        <XCircle size={14} /> Reject
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ flex: 1 }}
                        disabled={busy}
                        onClick={() => handleDecision("suspend")}
                      >
                        Suspend Account
                      </button>
                    </div>
                  </div>
                </div>

                {/* Audit Log */}
                <div className="panel">
                  <h3 className="serif" style={{ fontSize: "1.6rem", marginBottom: 14 }}>
                    Verification & Admin Activity Log
                  </h3>
                  <div style={{ display: "grid", gap: 10, maxHeight: 380, overflowY: "auto" }}>
                    {(detail.logs || []).map((log) => (
                      <div
                        key={log.id}
                        style={{
                          paddingBottom: 10,
                          borderBottom: "1px solid var(--border)",
                          fontSize: "0.84rem",
                        }}
                      >
                        <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                          <strong>
                            <Clock size={12} style={{ marginRight: 5 }} />
                            {log.action.replace(/_/g, " ")}
                          </strong>
                          <span style={{ color: "var(--charcoal-soft)" }}>
                            {new Date(log.created_at).toLocaleString("en-IN")}
                          </span>
                        </div>
                        <p style={{ margin: "4px 0 0", color: "var(--charcoal-soft)" }}>
                          {log.details} {log.actor_name ? `(by ${log.actor_name})` : ""}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
