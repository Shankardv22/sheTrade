const crypto = require("crypto");
const bcrypt = require("bcryptjs");

function getProviderConfig() {
  const emailConfigured = Boolean(
    (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) ||
      process.env.RESEND_API_KEY
  );
  const smsConfigured = Boolean(
    (process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_PHONE_NUMBER) ||
      process.env.MSG91_AUTH_KEY
  );
  const livenessConfigured = Boolean(
    process.env.LIVENESS_PROVIDER && process.env.LIVENESS_API_KEY
  );

  return {
    emailConfigured,
    smsConfigured,
    livenessConfigured,
    livenessProvider: process.env.LIVENESS_PROVIDER || null,
  };
}

function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

async function hashOtpCode(otp) {
  return bcrypt.hash(String(otp), 10);
}

async function verifyOtpHash(otp, hash) {
  if (!otp || !hash) return false;
  return bcrypt.compare(String(otp), hash);
}

async function dispatchEmailOtp({ email, otp, sellerName }) {
  const cfg = getProviderConfig();

  if (process.env.RESEND_API_KEY) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "SheTrade Verification <onboarding@resend.dev>",
        to: [email],
        subject: "SheTrade Seller Verification Code",
        text: `Hello ${sellerName || "Maker"}, your SheTrade email verification code is ${otp}. It expires in 10 minutes.`,
      }),
    });
    if (!res.ok) {
      throw new Error("Email OTP provider rejected request.");
    }
    return { delivered: true, mode: "resend_api" };
  }

  // No external email provider configured -> local server sandbox log only (never sent in API JSON)
  if (process.env.NODE_ENV !== "production") {
    console.info(`[SheTrade OTP Sandbox] Email OTP for ${email}: ${otp} (valid 10m)`);
  }
  return {
    delivered: false,
    mode: cfg.emailConfigured ? "smtp_placeholder" : "unconfigured_sandbox",
  };
}

async function dispatchSmsOtp({ phone, otp }) {
  const cfg = getProviderConfig();

  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_PHONE_NUMBER
  ) {
    const auth = Buffer.from(
      `${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`
    ).toString("base64");
    const body = new URLSearchParams({
      To: phone.startsWith("+") ? phone : `+91${phone}`,
      From: process.env.TWILIO_PHONE_NUMBER,
      Body: `Your SheTrade seller verification code is ${otp}. Valid for 10 minutes.`,
    });
    const res = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      }
    );
    if (!res.ok) {
      throw new Error("SMS OTP provider rejected request.");
    }
    return { delivered: true, mode: "twilio_api" };
  }

  if (process.env.NODE_ENV !== "production") {
    console.info(`[SheTrade OTP Sandbox] Mobile OTP for ${phone}: ${otp} (valid 10m)`);
  }
  return {
    delivered: false,
    mode: cfg.smsConfigured ? "sms_placeholder" : "unconfigured_sandbox",
  };
}

module.exports = {
  getProviderConfig,
  generateOtpCode,
  hashOtpCode,
  verifyOtpHash,
  dispatchEmailOtp,
  dispatchSmsOtp,
};
