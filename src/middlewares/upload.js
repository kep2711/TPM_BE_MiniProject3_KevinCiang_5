const fs = require("fs/promises");
const multer = require("multer");
const { upload } = require("../config/multer");
const AppError = require("../utils/AppError");
const { deleteUploadedFile } = require("../utils/fileHelper");

// "Magic bytes" = penanda awal isi file yang asli. MIME type dari client bisa
// dipalsukan, jadi isi file ikut diperiksa.
const SIGNATURES = {
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/png": (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  "image/gif": (b) => ["GIF87a", "GIF89a"].includes(b.subarray(0, 6).toString("ascii")),
  "image/webp": (b) => b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP",
};

async function hasValidSignature(file) {
  const handle = await fs.open(file.path, "r");
  try {
    const buf = Buffer.alloc(12);
    await handle.read(buf, 0, 12, 0);
    return SIGNATURES[file.mimetype](buf);
  } finally {
    await handle.close();
  }
}

/**
 * Middleware upload satu gambar dengan field form-data bernama "image".
 * Field "image" bersifat opsional; kalau ada, file disimpan ke disk dan req.file terisi.
 */
function uploadImage(req, res, next) {
  upload.single("image")(req, res, async (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE")
          return next(new AppError(413, "Ukuran gambar terlalu besar (maksimal 2 MB)"));
        if (err.code === "LIMIT_UNEXPECTED_FILE")
          return next(new AppError(400, 'Gunakan nama field "image" dan hanya satu file'));
        return next(new AppError(400, `Upload gagal: ${err.message}`));
      }
      return next(err);
    }

    if (!req.file) return next();

    try {
      if (!(await hasValidSignature(req.file))) {
        await deleteUploadedFile(req.file);
        req.file = undefined;
        return next(new AppError(400, "Isi file bukan gambar yang valid"));
      }
      next();
    } catch (e) {
      next(e); // errorHandler akan menghapus req.file
    }
  });
}

module.exports = { uploadImage };
