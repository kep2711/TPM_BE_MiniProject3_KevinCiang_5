const { rateLimit } = require("express-rate-limit");
const AppError = require("../utils/AppError");
const { authRateLimit } = require("../config/app.config");

// Dipasang di /api/auth/register dan /api/auth/login.
// Default: 10 percobaan GAGAL per 15 menit per IP. Setelah melewati batas -> 429.
// Request yang berhasil (status < 400) tidak dihitung, sehingga pengguna sah
// yang login dengan benar tidak ikut terkena batas.
const authLimiter = rateLimit({
  windowMs: authRateLimit.windowMs,
  limit: authRateLimit.max,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7", // kirim header RateLimit-* dan Retry-After
  legacyHeaders: false,
  handler: (req, res, next) =>
    next(new AppError(429, "Terlalu banyak percobaan, coba lagi beberapa menit lagi")),
});

module.exports = { authLimiter };
