function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 30, keyFn = null, message = "Too many requests. Please wait before trying again." }) {
  const hits = new Map();

  // Periodic cleanup of expired buckets
  setInterval(() => {
    const now = Date.now();
    for (const [key, entries] of hits.entries()) {
      const fresh = entries.filter((ts) => now - ts < windowMs);
      if (fresh.length === 0) hits.delete(key);
      else hits.set(key, fresh);
    }
  }, Math.min(windowMs, 5 * 60 * 1000)).unref();

  return (req, res, next) => {
    const now = Date.now();
    const rawKey = keyFn ? keyFn(req) : req.ip || req.headers["x-forwarded-for"] || "unknown";
    const key = String(rawKey);
    const list = (hits.get(key) || []).filter((ts) => now - ts < windowMs);

    if (list.length >= max) {
      return res.status(429).json({
        success: false,
        message,
      });
    }

    list.push(now);
    hits.set(key, list);
    next();
  };
}

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: "Too many authentication attempts. Please try again in a few minutes.",
});

const otpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  keyFn: (req) => `${req.ip}:${req.user?.id || "anon"}`,
  message: "OTP attempt limit reached. Please wait 15 minutes before retrying.",
});

const verificationUploadLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 12,
  keyFn: (req) => `${req.ip}:${req.user?.id || "anon"}`,
  message: "Too many verification uploads. Please try again later.",
});

module.exports = {
  createRateLimiter,
  authLimiter,
  otpLimiter,
  verificationUploadLimiter,
};
