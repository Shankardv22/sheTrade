const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const db = require("../config/db");
const { evaluateSellerFraudRisk } = require("../utils/fraudDetector");
const {
  getProviderConfig,
  generateOtpCode,
  hashOtpCode,
  verifyOtpHash,
  dispatchEmailOtp,
  dispatchSmsOtp,
} = require("../utils/verificationProviders");

const MAX_OTP_ATTEMPTS = 5;

async function ensureSellerVerificationRow(sellerId) {
  await db.query(
    `INSERT IGNORE INTO seller_verifications (seller_id, liveness_status, verification_status)
     SELECT u.id, 'not_configured', COALESCE(s.approval_status, 'pending')
     FROM users u
     LEFT JOIN sellers s ON s.user_id = u.id
     WHERE u.id = ?`,
    [sellerId]
  );
}

async function addVerificationLog({
  sellerId,
  actorId,
  actorRole,
  action,
  previousStatus = null,
  newStatus = null,
  details = "",
  ipAddress = null,
}) {
  await db.query(
    `INSERT INTO seller_verification_logs
     (seller_id, actor_id, actor_role, action, previous_status, new_status, details, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [sellerId, actorId || null, actorRole, action, previousStatus, newStatus, details, ipAddress]
  );
}

function sanitizeVerificationRow(row) {
  if (!row) return null;
  return {
    seller_id: row.seller_id,
    email_verified: Boolean(row.email_verified),
    email_verified_at: row.email_verified_at,
    email_otp_attempts: Number(row.email_otp_attempts || 0),
    mobile_verified: Boolean(row.mobile_verified),
    mobile_verified_at: row.mobile_verified_at,
    mobile_otp_attempts: Number(row.mobile_otp_attempts || 0),
    profile_submitted: Boolean(row.profile_submitted),
    profile_submitted_at: row.profile_submitted_at,
    liveness_status: row.liveness_status,
    liveness_provider: row.liveness_provider,
    liveness_notes: row.liveness_notes,
    application_submitted: Boolean(row.application_submitted),
    application_submitted_at: row.application_submitted_at,
    verification_status: row.verification_status,
    rejection_reason: row.rejection_reason,
    requested_info_note: row.requested_info_note,
    reviewed_at: row.reviewed_at,
    updated_at: row.updated_at,
  };
}

async function getMyVerificationStatus(req, res) {
  try {
    const sellerId = req.user.id;
    await ensureSellerVerificationRow(sellerId);

    const [svRows] = await db.query(
      "SELECT * FROM seller_verifications WHERE seller_id = ?",
      [sellerId]
    );
    const [sellerRows] = await db.query(
      `SELECT s.business_name, s.business_description, s.business_address, s.phone, s.city, s.state,
              s.craft_specialty, s.business_experience, s.approval_status, s.rejection_reason,
              sp.brand_name, sp.tagline, sp.location, sp.craft_category, sp.verified
       FROM sellers s
       LEFT JOIN seller_profiles sp ON sp.seller_id = s.user_id
       WHERE s.user_id = ?`,
      [sellerId]
    );
    const [mediaRows] = await db.query(
      "SELECT id, media_type, mime_type, provider_status, created_at FROM seller_verification_media WHERE seller_id = ? ORDER BY id DESC",
      [sellerId]
    );
    const [logs] = await db.query(
      "SELECT id, actor_role, action, previous_status, new_status, details, created_at FROM seller_verification_logs WHERE seller_id = ? ORDER BY id DESC LIMIT 20",
      [sellerId]
    );

    const providerConfig = getProviderConfig();

    res.json({
      success: true,
      verification: sanitizeVerificationRow(svRows[0]),
      sellerProfile: sellerRows[0] || null,
      mediaCount: mediaRows.length,
      media: mediaRows,
      logs,
      providers: providerConfig,
    });
  } catch (error) {
    console.error("Get verification status error:", error);
    res.status(500).json({ success: false, message: "Could not load verification status." });
  }
}

async function sendEmailOtp(req, res) {
  try {
    const sellerId = req.user.id;
    await ensureSellerVerificationRow(sellerId);

    const otp = generateOtpCode();
    const otpHash = await hashOtpCode(otp);

    await db.query(
      `UPDATE seller_verifications
       SET email_otp_hash = ?,
           email_otp_expires_at = DATE_ADD(NOW(), INTERVAL 10 MINUTE),
           email_otp_sent_count = email_otp_sent_count + 1
       WHERE seller_id = ?`,
      [otpHash, sellerId]
    );

    const dispatch = await dispatchEmailOtp({
      email: req.user.email,
      otp,
      sellerName: req.user.name,
    });

    await addVerificationLog({
      sellerId,
      actorId: sellerId,
      actorRole: "seller",
      action: "email_otp_requested",
      details: `Email OTP dispatched (${dispatch.mode}).`,
      ipAddress: req.ip,
    });

    await evaluateSellerFraudRisk(sellerId).catch(() => {});

    res.json({
      success: true,
      providerConfigured: dispatch.delivered,
      deliveryMode: dispatch.mode,
      message: dispatch.delivered
        ? `Verification code sent to ${req.user.email}.`
        : "Email OTP generated in local sandbox mode (no SMTP/Resend credentials configured). Check the backend server console for your code or configure SMTP/RESEND_API_KEY.",
    });
  } catch (error) {
    console.error("Send email OTP error:", error);
    res.status(500).json({ success: false, message: "Could not send email OTP." });
  }
}

async function verifyEmailOtp(req, res) {
  try {
    const sellerId = req.user.id;
    const otp = String(req.body.otp || "").trim();
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ success: false, message: "Enter a valid 6-digit OTP." });
    }

    const [rows] = await db.query(
      "SELECT email_otp_hash, email_otp_expires_at, email_otp_attempts, email_verified FROM seller_verifications WHERE seller_id = ?",
      [sellerId]
    );
    const sv = rows[0];
    if (!sv || !sv.email_otp_hash) {
      return res.status(400).json({ success: false, message: "Please request an email OTP first." });
    }
    if (sv.email_otp_attempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: "Maximum email OTP attempts exceeded. Please request a new code.",
      });
    }
    if (!sv.email_otp_expires_at || new Date(sv.email_otp_expires_at) < new Date()) {
      return res.status(400).json({ success: false, message: "Email OTP has expired. Request a new code." });
    }

    const match = await verifyOtpHash(otp, sv.email_otp_hash);
    if (!match) {
      await db.query(
        "UPDATE seller_verifications SET email_otp_attempts = email_otp_attempts + 1 WHERE seller_id = ?",
        [sellerId]
      );
      await evaluateSellerFraudRisk(sellerId).catch(() => {});
      return res.status(400).json({ success: false, message: "Incorrect email OTP." });
    }

    await db.query(
      `UPDATE seller_verifications
       SET email_verified = 1,
           email_verified_at = NOW(),
           email_otp_hash = NULL,
           email_otp_expires_at = NULL
       WHERE seller_id = ?`,
      [sellerId]
    );

    await addVerificationLog({
      sellerId,
      actorId: sellerId,
      actorRole: "seller",
      action: "email_verified",
      details: "Seller verified email address via OTP.",
      ipAddress: req.ip,
    });

    res.json({ success: true, message: "Email verified successfully." });
  } catch (error) {
    console.error("Verify email OTP error:", error);
    res.status(500).json({ success: false, message: "Could not verify email OTP." });
  }
}

async function sendMobileOtp(req, res) {
  try {
    const sellerId = req.user.id;
    await ensureSellerVerificationRow(sellerId);

    const [sellerRows] = await db.query(
      "SELECT COALESCE(s.phone, u.phone) AS phone FROM users u LEFT JOIN sellers s ON s.user_id = u.id WHERE u.id = ?",
      [sellerId]
    );
    const phone = sellerRows[0]?.phone;
    if (!phone) {
      return res.status(400).json({
        success: false,
        message: "No mobile number found on your seller profile.",
      });
    }

    const otp = generateOtpCode();
    const otpHash = await hashOtpCode(otp);

    await db.query(
      `UPDATE seller_verifications
       SET mobile_otp_hash = ?,
           mobile_otp_expires_at = DATE_ADD(NOW(), INTERVAL 10 MINUTE),
           mobile_otp_sent_count = mobile_otp_sent_count + 1
       WHERE seller_id = ?`,
      [otpHash, sellerId]
    );

    const dispatch = await dispatchSmsOtp({ phone, otp });

    await addVerificationLog({
      sellerId,
      actorId: sellerId,
      actorRole: "seller",
      action: "mobile_otp_requested",
      details: `Mobile OTP dispatched (${dispatch.mode}).`,
      ipAddress: req.ip,
    });

    await evaluateSellerFraudRisk(sellerId).catch(() => {});

    res.json({
      success: true,
      providerConfigured: dispatch.delivered,
      deliveryMode: dispatch.mode,
      message: dispatch.delivered
        ? "Verification code sent via SMS."
        : "Mobile OTP generated in local sandbox mode (no Twilio/MSG91 credentials configured). Check the backend server console for your code or configure TWILIO_* in server/.env.",
    });
  } catch (error) {
    console.error("Send mobile OTP error:", error);
    res.status(500).json({ success: false, message: "Could not send mobile OTP." });
  }
}

async function verifyMobileOtp(req, res) {
  try {
    const sellerId = req.user.id;
    const otp = String(req.body.otp || "").trim();
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ success: false, message: "Enter a valid 6-digit OTP." });
    }

    const [rows] = await db.query(
      "SELECT mobile_otp_hash, mobile_otp_expires_at, mobile_otp_attempts FROM seller_verifications WHERE seller_id = ?",
      [sellerId]
    );
    const sv = rows[0];
    if (!sv || !sv.mobile_otp_hash) {
      return res.status(400).json({ success: false, message: "Please request a mobile OTP first." });
    }
    if (sv.mobile_otp_attempts >= MAX_OTP_ATTEMPTS) {
      return res.status(429).json({
        success: false,
        message: "Maximum mobile OTP attempts exceeded. Please request a new code.",
      });
    }
    if (!sv.mobile_otp_expires_at || new Date(sv.mobile_otp_expires_at) < new Date()) {
      return res.status(400).json({ success: false, message: "Mobile OTP has expired. Request a new code." });
    }

    const match = await verifyOtpHash(otp, sv.mobile_otp_hash);
    if (!match) {
      await db.query(
        "UPDATE seller_verifications SET mobile_otp_attempts = mobile_otp_attempts + 1 WHERE seller_id = ?",
        [sellerId]
      );
      await evaluateSellerFraudRisk(sellerId).catch(() => {});
      return res.status(400).json({ success: false, message: "Incorrect mobile OTP." });
    }

    await db.query(
      `UPDATE seller_verifications
       SET mobile_verified = 1,
           mobile_verified_at = NOW(),
           mobile_otp_hash = NULL,
           mobile_otp_expires_at = NULL
       WHERE seller_id = ?`,
      [sellerId]
    );

    await addVerificationLog({
      sellerId,
      actorId: sellerId,
      actorRole: "seller",
      action: "mobile_verified",
      details: "Seller verified mobile number via OTP.",
      ipAddress: req.ip,
    });

    res.json({ success: true, message: "Mobile number verified successfully." });
  } catch (error) {
    console.error("Verify mobile OTP error:", error);
    res.status(500).json({ success: false, message: "Could not verify mobile OTP." });
  }
}

async function submitBusinessProfile(req, res) {
  try {
    const sellerId = req.user.id;
    const {
      business_name,
      business_address,
      business_description,
      craft_specialty,
      business_experience = "",
      city = "",
      state = "",
      phone = "",
    } = req.body;

    if (!business_name?.trim() || !business_address?.trim() || !business_description?.trim() || !craft_specialty?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Business name, address, description, and product category are required.",
      });
    }

    await ensureSellerVerificationRow(sellerId);

    const cleanPhone = String(phone || req.user.phone || "").replace(/\D/g, "");
    await db.query(
      `UPDATE sellers
       SET business_name = ?, business_address = ?, business_description = ?,
           craft_specialty = ?, business_experience = ?, city = ?, state = ?,
           phone = COALESCE(NULLIF(?, ''), phone)
       WHERE user_id = ?`,
      [
        business_name.trim(),
        business_address.trim(),
        business_description.trim(),
        craft_specialty.trim(),
        business_experience.trim() || null,
        city.trim() || null,
        state.trim() || null,
        cleanPhone,
        sellerId,
      ]
    );

    await db.query(
      `UPDATE seller_profiles
       SET brand_name = ?, bio = ?, location = ?, craft_category = ?, business_experience = ?
       WHERE seller_id = ?`,
      [
        business_name.trim(),
        business_description.trim(),
        [city, state].filter(Boolean).join(", ") || business_address.trim(),
        craft_specialty.trim(),
        business_experience.trim() || null,
        sellerId,
      ]
    );

    await db.query(
      "UPDATE seller_verifications SET profile_submitted = 1, profile_submitted_at = NOW() WHERE seller_id = ?",
      [sellerId]
    );

    await addVerificationLog({
      sellerId,
      actorId: sellerId,
      actorRole: "seller",
      action: "business_profile_updated",
      details: `Submitted studio profile for "${business_name.trim()}".`,
      ipAddress: req.ip,
    });

    await evaluateSellerFraudRisk(sellerId).catch(() => {});

    res.json({ success: true, message: "Business profile saved for verification." });
  } catch (error) {
    console.error("Submit business profile error:", error);
    res.status(500).json({ success: false, message: "Could not save business profile." });
  }
}

async function submitLivenessMedia(req, res) {
  try {
    const sellerId = req.user.id;
    await ensureSellerVerificationRow(sellerId);

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please capture a live photo using your camera.",
      });
    }

    const captureSource = String(req.body.capture_source || "").trim();
    const challenge = String(req.body.liveness_challenge || "").trim().slice(0, 160);
    const capturedAtMs = Number(req.body.captured_at || 0);

    if (captureSource !== "live_camera") {
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({
        success: false,
        message: "Live browser camera capture is mandatory. Manual gallery file uploads are not permitted.",
      });
    }

    const nowMs = Date.now();
    if (!Number.isFinite(capturedAtMs) || Math.abs(nowMs - capturedAtMs) > 10 * 60 * 1000) {
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({
        success: false,
        message: "Live capture session expired. Please take a fresh photo with your camera.",
      });
    }

    const buffer = fs.readFileSync(req.file.path);
    const fileHash = crypto.createHash("sha256").update(buffer).digest("hex");
    const providers = getProviderConfig();

    const providerStatus = providers.livenessConfigured
      ? "submitted_to_provider"
      : "pending_manual_review";
    const livenessStatus = providers.livenessConfigured
      ? "submitted"
      : "pending_manual_review";

    await db.query(
      `INSERT INTO seller_verification_media
       (seller_id, media_type, file_path, file_hash, mime_type, provider_status, capture_source, liveness_challenge, retain_until)
       VALUES (?, 'liveness_selfie', ?, ?, ?, ?, 'live_camera', ?, DATE_ADD(NOW(), INTERVAL 30 DAY))`,
      [sellerId, req.file.filename, fileHash, req.file.mimetype, providerStatus, challenge || null]
    );

    await db.query(
      `UPDATE seller_verifications
       SET liveness_status = ?,
           liveness_provider = ?,
           liveness_notes = ?
       WHERE seller_id = ?`,
      [
        livenessStatus,
        providers.livenessProvider || "manual_review_only",
        providers.livenessConfigured
          ? "Live camera capture submitted to configured liveness provider."
          : "Live camera capture stored privately (30-day retention) for manual admin review only; never used to infer or verify gender.",
        sellerId,
      ]
    );

    await addVerificationLog({
      sellerId,
      actorId: sellerId,
      actorRole: "seller",
      action: "liveness_media_submitted",
      details: providers.livenessConfigured
        ? `Live camera capture submitted to liveness provider (cue: ${challenge || "standard"}).`
        : `Live camera capture saved privately for manual admin review (cue: ${challenge || "standard"}; no automated liveness provider configured).`,
      ipAddress: req.ip,
    });

    await evaluateSellerFraudRisk(sellerId).catch(() => {});

    res.status(201).json({
      success: true,
      liveness_status: livenessStatus,
      providerConfigured: providers.livenessConfigured,
      message: providers.livenessConfigured
        ? "Live camera capture submitted for liveness verification."
        : "Live camera photo saved privately for pending manual admin review.",
    });
  } catch (error) {
    console.error("Submit liveness error:", error);
    res.status(500).json({ success: false, message: "Could not save live camera capture." });
  }
}

async function submitSellerApplication(req, res) {
  try {
    const sellerId = req.user.id;
    await ensureSellerVerificationRow(sellerId);

    const [svRows] = await db.query(
      "SELECT * FROM seller_verifications WHERE seller_id = ?",
      [sellerId]
    );
    const sv = svRows[0];

    if (!sv.email_verified || !sv.mobile_verified) {
      return res.status(400).json({
        success: false,
        message: "Please verify both your email and mobile number via OTP before submitting.",
      });
    }
    if (!sv.profile_submitted) {
      return res.status(400).json({
        success: false,
        message: "Please complete your seller business profile first.",
      });
    }

    const prevStatus = sv.verification_status;
    await db.query(
      `UPDATE seller_verifications
       SET application_submitted = 1,
           application_submitted_at = NOW(),
           verification_status = 'under_review',
           requested_info_note = NULL
       WHERE seller_id = ?`,
      [sellerId]
    );
    await db.query(
      "UPDATE sellers SET approval_status = 'under_review' WHERE user_id = ?",
      [sellerId]
    );
    await db.query(
      "UPDATE seller_profiles SET verification_status = 'under_review' WHERE seller_id = ?",
      [sellerId]
    );

    const risk = await evaluateSellerFraudRisk(sellerId);

    await addVerificationLog({
      sellerId,
      actorId: sellerId,
      actorRole: "seller",
      action: "application_submitted",
      previousStatus: prevStatus,
      newStatus: "under_review",
      details: `Application submitted for admin review. Risk level: ${risk?.risk_level || "low"} (${risk?.risk_score || 0}).`,
      ipAddress: req.ip,
    });

    res.json({
      success: true,
      message: "Your seller application has been submitted and is now Under Review by the SheTrade admin team.",
      verification_status: "under_review",
    });
  } catch (error) {
    console.error("Submit application error:", error);
    res.status(500).json({ success: false, message: "Could not submit application." });
  }
}

// --- ADMIN ENDPOINTS ---

async function listAdminVerifications(req, res) {
  try {
    const { status = "", risk = "" } = req.query;
    const conditions = ["u.role = 'seller'"];
    const params = [];

    if (status && status !== "all") {
      conditions.push("COALESCE(s.approval_status, 'pending') = ?");
      params.push(status);
    }
    if (risk && risk !== "all") {
      conditions.push("COALESCE(sra.risk_level, 'low') = ?");
      params.push(risk);
    }

    const [rows] = await db.query(
      `SELECT u.id AS seller_id, u.name, u.email, u.phone AS user_phone, u.status AS user_status, u.created_at,
              s.business_name, s.business_address, s.business_description, s.craft_specialty, s.business_experience,
              s.city, s.state, COALESCE(s.approval_status, 'pending') AS approval_status, s.rejection_reason,
              sv.email_verified, sv.mobile_verified, sv.profile_submitted, sv.liveness_status,
              sv.application_submitted, sv.application_submitted_at, sv.requested_info_note, sv.reviewed_at,
              COALESCE(sra.risk_score, 0) AS risk_score,
              COALESCE(sra.risk_level, 'low') AS risk_level,
              sra.signals_json,
              COALESCE(sra.requires_manual_review, 0) AS requires_manual_review,
              (SELECT COUNT(*) FROM seller_verification_media svm WHERE svm.seller_id = u.id) AS media_count
       FROM users u
       LEFT JOIN sellers s ON s.user_id = u.id
       LEFT JOIN seller_verifications sv ON sv.seller_id = u.id
       LEFT JOIN seller_risk_assessments sra ON sra.seller_id = u.id
       WHERE ${conditions.join(" AND ")}
       ORDER BY FIELD(COALESCE(s.approval_status, 'pending'), 'under_review', 'pending', 'rejected', 'suspended', 'approved'), u.id DESC`,
      params
    );

    const applications = rows.map((r) => {
      let signals = [];
      try {
        signals = r.signals_json ? JSON.parse(r.signals_json) : [];
      } catch {
        signals = [];
      }
      return {
        ...r,
        email_verified: Boolean(r.email_verified),
        mobile_verified: Boolean(r.mobile_verified),
        profile_submitted: Boolean(r.profile_submitted),
        application_submitted: Boolean(r.application_submitted),
        requires_manual_review: Boolean(r.requires_manual_review),
        risk_signals: signals,
        signals_json: undefined,
      };
    });

    res.json({ success: true, applications });
  } catch (error) {
    console.error("List admin verifications error:", error);
    res.status(500).json({ success: false, message: "Could not load seller applications." });
  }
}

async function getAdminVerificationDetail(req, res) {
  try {
    const sellerId = Number(req.params.sellerId);
    const [rows] = await db.query(
      `SELECT u.id AS seller_id, u.name, u.email, u.phone AS user_phone, u.status AS user_status, u.registration_ip, u.created_at,
              s.business_name, s.business_address, s.business_description, s.craft_specialty, s.business_experience,
              s.city, s.state, COALESCE(s.approval_status, 'pending') AS approval_status, s.rejection_reason, s.admin_notes,
              sv.email_verified, sv.email_verified_at, sv.email_otp_attempts, sv.email_otp_sent_count,
              sv.mobile_verified, sv.mobile_verified_at, sv.mobile_otp_attempts, sv.mobile_otp_sent_count,
              sv.profile_submitted, sv.profile_submitted_at, sv.liveness_status, sv.liveness_provider, sv.liveness_notes,
              sv.application_submitted, sv.application_submitted_at, sv.verification_status, sv.requested_info_note, sv.reviewed_at,
              COALESCE(sra.risk_score, 0) AS risk_score,
              COALESCE(sra.risk_level, 'low') AS risk_level,
              sra.signals_json, sra.requires_manual_review, sra.evaluated_at
       FROM users u
       LEFT JOIN sellers s ON s.user_id = u.id
       LEFT JOIN seller_verifications sv ON sv.seller_id = u.id
       LEFT JOIN seller_risk_assessments sra ON sra.seller_id = u.id
       WHERE u.id = ? AND u.role = 'seller'`,
      [sellerId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Seller application not found." });
    }

    const detail = rows[0];
    let riskSignals = [];
    try {
      riskSignals = detail.signals_json ? JSON.parse(detail.signals_json) : [];
    } catch {
      riskSignals = [];
    }

    const [media] = await db.query(
      "SELECT id, media_type, mime_type, provider_status, created_at FROM seller_verification_media WHERE seller_id = ? ORDER BY id DESC",
      [sellerId]
    );
    const [logs] = await db.query(
      `SELECT svl.*, actor.name AS actor_name
       FROM seller_verification_logs svl
       LEFT JOIN users actor ON actor.id = svl.actor_id
       WHERE svl.seller_id = ?
       ORDER BY svl.id DESC`,
      [sellerId]
    );
    const [products] = await db.query(
      "SELECT id, product_name, price, stock, category, status FROM products WHERE seller_id = ?",
      [sellerId]
    );

    res.json({
      success: true,
      application: {
        ...detail,
        email_verified: Boolean(detail.email_verified),
        mobile_verified: Boolean(detail.mobile_verified),
        profile_submitted: Boolean(detail.profile_submitted),
        application_submitted: Boolean(detail.application_submitted),
        requires_manual_review: Boolean(detail.requires_manual_review),
        risk_signals: riskSignals,
        signals_json: undefined,
      },
      media,
      logs,
      products,
    });
  } catch (error) {
    console.error("Admin verification detail error:", error);
    res.status(500).json({ success: false, message: "Could not load application details." });
  }
}

async function streamVerificationMedia(req, res) {
  try {
    const sellerId = Number(req.params.sellerId);
    const mediaId = Number(req.params.mediaId);
    const [rows] = await db.query(
      "SELECT file_path, mime_type FROM seller_verification_media WHERE id = ? AND seller_id = ?",
      [mediaId, sellerId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Media not found." });
    }
    const fullPath = path.join(__dirname, "..", "private_verification_media", rows[0].file_path);
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ success: false, message: "Media file missing on disk." });
    }
    res.setHeader("Content-Type", rows[0].mime_type);
    res.setHeader("Cache-Control", "no-store");
    fs.createReadStream(fullPath).pipe(res);
  } catch (error) {
    console.error("Stream verification media error:", error);
    res.status(500).json({ success: false, message: "Could not load verification media." });
  }
}

async function reassessSellerRisk(req, res) {
  try {
    const sellerId = Number(req.params.sellerId);
    const assessment = await evaluateSellerFraudRisk(sellerId);
    if (!assessment) {
      return res.status(404).json({ success: false, message: "Seller not found." });
    }
    await addVerificationLog({
      sellerId,
      actorId: req.user.id,
      actorRole: "admin",
      action: "risk_reassessed",
      details: `Admin re-ran fraud risk assessment: ${assessment.risk_level} (${assessment.risk_score}).`,
      ipAddress: req.ip,
    });
    res.json({ success: true, assessment });
  } catch (error) {
    console.error("Reassess risk error:", error);
    res.status(500).json({ success: false, message: "Could not re-evaluate risk." });
  }
}

async function adminDecision(req, res) {
  const connection = await db.getConnection();
  try {
    const sellerId = Number(req.params.sellerId);
    const { decision, reason = "", note = "" } = req.body;
    const allowed = ["approve", "reject", "request_info", "suspend", "reactivate"];
    if (!allowed.includes(decision)) {
      return res.status(400).json({ success: false, message: "Invalid admin decision." });
    }

    if (decision === "reject" && !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a clear rejection reason for the seller.",
      });
    }
    if (decision === "request_info" && !note.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please specify what additional information is needed.",
      });
    }

    const [sellerRows] = await connection.query(
      "SELECT approval_status FROM sellers WHERE user_id = ?",
      [sellerId]
    );
    if (sellerRows.length === 0) {
      return res.status(404).json({ success: false, message: "Seller not found." });
    }
    const prevStatus = sellerRows[0].approval_status;

    let nextStatus = prevStatus;
    let userStatus = "active";
    let profileVerified = 0;
    let rejectionReason = null;
    let requestedInfoNote = null;
    let logDetails = "";

    if (decision === "approve" || decision === "reactivate") {
      nextStatus = "approved";
      userStatus = "active";
      profileVerified = 1;
      logDetails =
        decision === "reactivate"
          ? `Seller studio reactivated by admin.${note ? ` Note: ${note}` : ""}`
          : `Seller application approved by admin.${note ? ` Note: ${note}` : ""}`;
    } else if (decision === "reject") {
      nextStatus = "rejected";
      userStatus = "active";
      profileVerified = 0;
      rejectionReason = reason.trim();
      logDetails = `Seller application rejected. Reason: ${rejectionReason}`;
    } else if (decision === "request_info") {
      nextStatus = "pending";
      userStatus = "active";
      profileVerified = 0;
      requestedInfoNote = note.trim();
      logDetails = `Additional information requested: ${requestedInfoNote}`;
    } else if (decision === "suspend") {
      nextStatus = "suspended";
      userStatus = "suspended";
      profileVerified = 0;
      rejectionReason = reason.trim() || "Account suspended during marketplace compliance review.";
      logDetails = `Seller account suspended. Reason: ${rejectionReason}`;
    }

    await connection.beginTransaction();

    await connection.query(
      `UPDATE sellers
       SET approval_status = ?, rejection_reason = ?, admin_notes = COALESCE(NULLIF(?, ''), admin_notes)
       WHERE user_id = ?`,
      [nextStatus, rejectionReason, note.trim(), sellerId]
    );

    await connection.query(
      "UPDATE seller_profiles SET verified = ?, verification_status = ? WHERE seller_id = ?",
      [profileVerified, nextStatus, sellerId]
    );

    await connection.query("UPDATE users SET status = ? WHERE id = ?", [userStatus, sellerId]);

    await connection.query(
      `INSERT INTO seller_verifications (seller_id, verification_status, rejection_reason, requested_info_note, reviewed_by, reviewed_at)
       VALUES (?, ?, ?, ?, ?, NOW())
       ON DUPLICATE KEY UPDATE
         verification_status = VALUES(verification_status),
         rejection_reason = VALUES(rejection_reason),
         requested_info_note = VALUES(requested_info_note),
         reviewed_by = VALUES(reviewed_by),
         reviewed_at = NOW()`,
      [sellerId, nextStatus, rejectionReason, requestedInfoNote, req.user.id]
    );

    await connection.query(
      `INSERT INTO seller_verification_logs
       (seller_id, actor_id, actor_role, action, previous_status, new_status, details, ip_address)
       VALUES (?, ?, 'admin', ?, ?, ?, ?, ?)`,
      [sellerId, req.user.id, `admin_${decision}`, prevStatus, nextStatus, logDetails, req.ip]
    );

    await connection.commit();

    res.json({
      success: true,
      message: `Seller status updated to ${nextStatus}.`,
      approval_status: nextStatus,
    });
  } catch (error) {
    await connection.rollback();
    console.error("Admin decision error:", error);
    res.status(500).json({ success: false, message: "Could not apply admin decision." });
  } finally {
    connection.release();
  }
}

async function deleteVerificationMedia(req, res) {
  try {
    const sellerId = Number(req.params.sellerId);
    const mediaId = Number(req.params.mediaId);
    const [rows] = await db.query(
      "SELECT id, file_path FROM seller_verification_media WHERE id = ? AND seller_id = ?",
      [mediaId, sellerId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Verification media record not found." });
    }
    const fullPath = path.join(__dirname, "..", "private_verification_media", rows[0].file_path);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
    await db.query("DELETE FROM seller_verification_media WHERE id = ? AND seller_id = ?", [
      mediaId,
      sellerId,
    ]);
    await addVerificationLog({
      sellerId,
      actorId: req.user.id,
      actorRole: "admin",
      action: "verification_media_deleted",
      details: `Private verification media #${mediaId} deleted under privacy retention control.`,
      ipAddress: req.ip,
    });
    return res.json({ success: true, message: "Private verification media deleted." });
  } catch (error) {
    console.error("Delete verification media error:", error);
    return res.status(500).json({ success: false, message: "Could not delete verification media." });
  }
}

/**
 * submitRegistrationSelfie — called right after seller registration.
 * Accepts a live-camera selfie without requiring OTP or timestamp checks,
 * since the user just registered and may not have the OTP flow done yet.
 */
async function submitRegistrationSelfie(req, res) {
  try {
    const sellerId = req.user.id;
    await ensureSellerVerificationRow(sellerId);

    if (!req.file) {
      return res.status(400).json({ success: false, message: "No selfie file received." });
    }

    const buffer = fs.readFileSync(req.file.path);
    const fileHash = crypto.createHash("sha256").update(buffer).digest("hex");

    // Check for reused photos (basic duplicate detection)
    const [dup] = await db.query(
      "SELECT seller_id FROM seller_verification_media WHERE file_hash = ? AND seller_id != ?",
      [fileHash, sellerId]
    );

    const notes = dup.length > 0
      ? "⚠️ DUPLICATE HASH DETECTED — same photo used in another registration. Flagged for manual review."
      : "Live camera selfie captured during initial seller registration. Awaiting manual admin review.";

    await db.query(
      `INSERT INTO seller_verification_media
       (seller_id, media_type, file_path, file_hash, mime_type, provider_status, capture_source, retain_until)
       VALUES (?, 'liveness_selfie', ?, ?, ?, 'pending_manual_review', 'live_camera', DATE_ADD(NOW(), INTERVAL 60 DAY))`,
      [sellerId, req.file.filename, fileHash, req.file.mimetype]
    );

    // Update sellers table with photo path
    await db.query(
      `UPDATE sellers SET verification_photo_path = ?, verification_status = 'submitted', verification_submitted_at = NOW() WHERE user_id = ?`,
      [req.file.filename, sellerId]
    ).catch(() => {}); // non-fatal if column doesn't exist yet

    await db.query(
      `UPDATE seller_verifications SET liveness_status = 'pending_manual_review', liveness_provider = 'manual_review_only', liveness_notes = ? WHERE seller_id = ?`,
      [notes, sellerId]
    );

    if (dup.length > 0) {
      await db.query(
        "UPDATE sellers SET approval_status = 'under_review', admin_notes = ? WHERE user_id = ?",
        ["Flagged: duplicate verification photo hash detected during registration.", sellerId]
      ).catch(() => {});
    }

    await addVerificationLog({
      sellerId, actorId: sellerId, actorRole: "seller",
      action: "registration_selfie_submitted",
      details: notes,
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      message: "Verification photo received. Our team will review your application within 1–2 business days.",
    });
  } catch (error) {
    console.error("Registration selfie error:", error);
    if (req.file?.path) fs.unlink(req.file.path, () => {});
    res.status(500).json({ success: false, message: "Could not save verification photo." });
  }
}

module.exports = {
  getMyVerificationStatus,
  sendEmailOtp,
  verifyEmailOtp,
  sendMobileOtp,
  verifyMobileOtp,
  submitBusinessProfile,
  submitLivenessMedia,
  submitRegistrationSelfie,
  submitSellerApplication,
  listAdminVerifications,
  getAdminVerificationDetail,
  streamVerificationMedia,
  deleteVerificationMedia,
  reassessSellerRisk,
  adminDecision,
};
