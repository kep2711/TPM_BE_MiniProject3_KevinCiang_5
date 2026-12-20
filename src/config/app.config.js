require("dotenv").config();
const path = require("path");

// JWT_SECRET wajib ada. Lebih baik server gagal start daripada berjalan
// dengan secret kosong (token bisa dipalsukan).
if (!process.env.JWT_SECRET) {
  throw new Error("JWT_SECRET belum diisi di file .env");
}

module.exports = {
  port: process.env.PORT || 3000,
  corsOrigin: process.env.CORS_ORIGIN || "*",
  pagination: { defaultPageSize: 10, maxPageSize: 50 },

  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || "1d",
  },

  bcryptRounds: 10,

  // Folder penyimpanan file upload (di root project) dan prefix URL publiknya.
  uploadDir: path.join(__dirname, "..", "..", "uploads"),
  uploadUrlPrefix: "/uploads",
  maxUploadSize: 2 * 1024 * 1024, // 2 MB

  // Batas request pada /api/auth/* (anti brute-force)
  authRateLimit: {
    windowMs: (Number(process.env.AUTH_RATE_WINDOW_MIN) || 15) * 60 * 1000,
    max: Number(process.env.AUTH_RATE_MAX) || 10,
  },

  mail: {
    host: process.env.MAIL_HOST,
    port: Number(process.env.MAIL_PORT) || 2525,
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
    from: process.env.MAIL_FROM || '"CafeVin" <no-reply@cafevin.test>',
  },
};
