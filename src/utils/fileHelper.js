const fs = require("fs/promises");
const path = require("path");
const { uploadDir, uploadUrlPrefix } = require("../config/app.config");

/** Hapus file hasil upload (objek req.file milik Multer). Tidak pernah melempar error. */
async function deleteUploadedFile(file) {
  if (!file || !file.path) return;
  try {
    await fs.unlink(file.path);
  } catch (err) {
    if (err.code !== "ENOENT") console.error("[file] Gagal hapus file:", err.message);
  }
}

/**
 * Hapus file lokal berdasarkan nilai imageUrl di database (mis. "/uploads/abc.png").
 * URL eksternal (mis. placehold.co dari seed) diabaikan.
 * path.basename mencegah path traversal ("../").
 */
async function deleteStoredImage(imageUrl) {
  if (!imageUrl || !imageUrl.startsWith(uploadUrlPrefix + "/")) return;
  const filePath = path.join(uploadDir, path.basename(imageUrl));
  try {
    await fs.unlink(filePath);
  } catch (err) {
    if (err.code !== "ENOENT") console.error("[file] Gagal hapus file lama:", err.message);
  }
}

/** Ubah nama file hasil upload menjadi path yang disimpan di database. */
const toImageUrl = (file) => `${uploadUrlPrefix}/${file.filename}`;

module.exports = { deleteUploadedFile, deleteStoredImage, toImageUrl };
