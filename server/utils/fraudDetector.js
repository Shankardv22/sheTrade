const db = require("../config/db");

function normalizeEmailForAliasCheck(email) {
  const [local = "", domain = ""] = String(email || "").trim().toLowerCase().split("@");
  if (!local || !domain) return String(email || "").trim().toLowerCase();
  const baseLocal = local.split("+")[0].replace(/\./g, "");
  return `${baseLocal}@${domain}`;
}

function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .trim();
}

/**
 * Evaluates behavioral & duplicate-pattern risk signals for a seller application.
 * IMPORTANT: Never infers or predicts gender and never automatically rejects an account.
 */
async function evaluateSellerFraudRisk(sellerId) {
  const [userRows] = await db.query(
    `SELECT u.id, u.name, u.email, u.phone, u.registration_ip, u.created_at,
            s.business_name, s.business_address, s.business_description, s.phone AS seller_phone,
            sv.email_otp_attempts, sv.email_otp_sent_count,
            sv.mobile_otp_attempts, sv.mobile_otp_sent_count
     FROM users u
     LEFT JOIN sellers s ON s.user_id = u.id
     LEFT JOIN seller_verifications sv ON sv.seller_id = u.id
     WHERE u.id = ?`,
    [sellerId]
  );

  if (userRows.length === 0) return null;
  const seller = userRows[0];
  const signals = [];
  let score = 0;

  const phone = (seller.seller_phone || seller.phone || "").trim();
  const normEmail = normalizeEmailForAliasCheck(seller.email);
  const normBizName = normalizeText(seller.business_name);
  const normBizAddr = normalizeText(seller.business_address);

  // 1. Multiple accounts using the same phone number
  if (phone) {
    const [phoneMatches] = await db.query(
      `SELECT u.id, u.role FROM users u
       LEFT JOIN sellers s ON s.user_id = u.id
       WHERE u.id != ? AND (u.phone = ? OR s.phone = ?)`,
      [sellerId, phone, phone]
    );
    if (phoneMatches.length > 0) {
      score += 35;
      signals.push({
        code: "duplicate_phone",
        severity: "high",
        points: 35,
        message: `Mobile number matches ${phoneMatches.length} other registered account(s).`,
      });
    }
  }

  // 2. Repeated / email-alias pattern across existing accounts
  const [otherUsers] = await db.query(
    "SELECT id, email, registration_ip, created_at FROM users WHERE id != ?",
    [sellerId]
  );
  const aliasMatches = otherUsers.filter(
    (u) => normalizeEmailForAliasCheck(u.email) === normEmail
  );
  if (aliasMatches.length > 0) {
    score += 30;
    signals.push({
      code: "repeated_email_pattern",
      severity: "high",
      points: 30,
      message: `Email matches normalized alias pattern of ${aliasMatches.length} existing account(s).`,
    });
  }

  // 3. Duplicate business name or address
  if (normBizName || normBizAddr) {
    const [otherSellers] = await db.query(
      "SELECT user_id, business_name, business_address FROM sellers WHERE user_id != ?",
      [sellerId]
    );
    const dupBizName = normBizName
      ? otherSellers.filter((s) => normalizeText(s.business_name) === normBizName)
      : [];
    const dupBizAddr =
      normBizAddr && normBizAddr.length >= 8
        ? otherSellers.filter((s) => normalizeText(s.business_address) === normBizAddr)
        : [];

    if (dupBizName.length > 0) {
      score += 30;
      signals.push({
        code: "duplicate_business_name",
        severity: "high",
        points: 30,
        message: `Business name "${seller.business_name}" matches another seller studio.`,
      });
    }
    if (dupBizAddr.length > 0) {
      score += 25;
      signals.push({
        code: "duplicate_business_address",
        severity: "medium",
        points: 25,
        message: "Business address is identical to another seller application.",
      });
    }
  }

  // 4. Reused verification media (SHA-256 hash match across accounts)
  const [myMedia] = await db.query(
    "SELECT file_hash FROM seller_verification_media WHERE seller_id = ?",
    [sellerId]
  );
  if (myMedia.length > 0) {
    const hashes = myMedia.map((m) => m.file_hash);
    const [reused] = await db.query(
      "SELECT DISTINCT seller_id FROM seller_verification_media WHERE seller_id != ? AND file_hash IN (?)",
      [sellerId, hashes]
    );
    if (reused.length > 0) {
      score += 45;
      signals.push({
        code: "reused_verification_media",
        severity: "high",
        points: 45,
        message: `Submitted verification media hash matches ${reused.length} other seller account(s).`,
      });
    }
  }

  // 5. Repeated failed OTP attempts or excessive OTP requests
  const failedAttempts =
    Number(seller.email_otp_attempts || 0) + Number(seller.mobile_otp_attempts || 0);
  const sentTotal =
    Number(seller.email_otp_sent_count || 0) + Number(seller.mobile_otp_sent_count || 0);

  if (failedAttempts >= 5) {
    score += 30;
    signals.push({
      code: "excessive_failed_otps",
      severity: "high",
      points: 30,
      message: `${failedAttempts} failed OTP verification attempts recorded.`,
    });
  } else if (failedAttempts >= 2) {
    score += 15;
    signals.push({
      code: "repeated_failed_otps",
      severity: "medium",
      points: 15,
      message: `${failedAttempts} failed OTP attempts recorded.`,
    });
  }

  if (sentTotal >= 6) {
    score += 15;
    signals.push({
      code: "high_otp_resends",
      severity: "medium",
      points: 15,
      message: `Unusually high OTP resend frequency (${sentTotal} codes requested).`,
    });
  }

  // 6. Unusual account creation pattern (same IP or rapid burst of seller signups)
  if (seller.registration_ip) {
    const [sameIpRows] = await db.query(
      `SELECT COUNT(*) AS cnt FROM users
       WHERE id != ? AND role = 'seller' AND registration_ip = ?
         AND created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR)`,
      [sellerId, seller.registration_ip]
    );
    if (Number(sameIpRows[0].cnt) >= 2) {
      score += 25;
      signals.push({
        code: "same_ip_seller_burst",
        severity: "medium",
        points: 25,
        message: `${Number(sameIpRows[0].cnt) + 1} seller registrations originated from the same IP within 24 hours.`,
      });
    }
  }

  // 7. Sparse business description
  if (!seller.business_description || seller.business_description.trim().length < 20) {
    score += 10;
    signals.push({
      code: "minimal_business_description",
      severity: "low",
      points: 10,
      message: "Business description is very brief (under 20 characters); verify craft authenticity during review.",
    });
  }

  const boundedScore = Math.min(100, score);
  const riskLevel = boundedScore >= 55 ? "high" : boundedScore >= 25 ? "medium" : "low";
  const requiresManualReview = boundedScore >= 25 ? 1 : 0;

  if (signals.length === 0) {
    signals.push({
      code: "no_anomalies_detected",
      severity: "low",
      points: 0,
      message: "No duplicate phones, duplicate business details, reused media, or OTP anomalies detected.",
    });
  }

  await db.query(
    `INSERT INTO seller_risk_assessments (seller_id, risk_score, risk_level, signals_json, requires_manual_review)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       risk_score = VALUES(risk_score),
       risk_level = VALUES(risk_level),
       signals_json = VALUES(signals_json),
       requires_manual_review = VALUES(requires_manual_review)`,
    [sellerId, boundedScore, riskLevel, JSON.stringify(signals), requiresManualReview]
  );

  return {
    seller_id: sellerId,
    risk_score: boundedScore,
    risk_level: riskLevel,
    requires_manual_review: Boolean(requiresManualReview),
    signals,
  };
}

module.exports = { evaluateSellerFraudRisk, normalizeEmailForAliasCheck };
