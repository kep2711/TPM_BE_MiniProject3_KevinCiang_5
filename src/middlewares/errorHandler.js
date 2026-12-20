const multer = require("multer");
const AppError = require("../utils/AppError");
const { deleteUploadedFile } = require("../utils/fileHelper");

const notFound = (req, res, next) =>
  next(
    new AppError(
      404,
      `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
    ),
  );

const errorHandler = async (err, req, res, next) => {
  // Siklus file: request GAGAL (validasi, 403, error database, dll.) tetapi
  // file sudah terlanjur tersimpan oleh Multer -> hapus agar tidak jadi sampah.
  if (req.file) await deleteUploadedFile(req.file);

  let {
    status = 500,
    message = "Terjadi kesalahan pada server",
    details,
  } = err;

  if (err.code === "P2025") {
    status = 404;
    message = "Data tidak ditemukan";
  } else if (err.code === "P2002") {
    status = 409;
    message = "Data duplikat, nilai harus unik";
  } else if (err.code === "P2003") {
    status = 409;
    message = "Data masih berelasi dengan data lain atau relasi tidak valid";
  } else if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Format JSON tidak valid";
  } else if (err instanceof multer.MulterError) {
    status = 400;
    message = `Upload gagal: ${err.message}`;
  }

  if (!Number.isInteger(status) || status < 400 || status > 599) status = 500;

  if (status >= 500) {
    console.error(err);
    message = "Terjadi kesalahan pada server";
  }

  res.status(status).json({
    success: false,
    message,
    ...(details && { errors: details }),
  });
};

module.exports = { notFound, errorHandler };
