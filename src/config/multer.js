const multer = require("multer");
const crypto = require("crypto");
const fs = require("fs");
const AppError = require("../utils/AppError");
const { uploadDir, maxUploadSize } = require("./app.config");

// Hanya format gambar ini yang diterima. Ekstensi file ditentukan dari
// MIME type (bukan dari nama asli file) agar nama berbahaya tidak ikut tersimpan.
const ALLOWED_TYPES = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/gif": ".gif",
};

fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  // Nama acak -> tidak bisa bentrok dan tidak bisa ditebak
  filename: (req, file, cb) =>
    cb(null, `${Date.now()}-${crypto.randomUUID()}${ALLOWED_TYPES[file.mimetype]}`),
});

const fileFilter = (req, file, cb) => {
  if (ALLOWED_TYPES[file.mimetype]) return cb(null, true);
  cb(new AppError(400, "File harus berupa gambar (JPEG, PNG, WEBP, atau GIF)"));
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: maxUploadSize, files: 1 },
});

module.exports = { upload, ALLOWED_TYPES };
