const AppError = require("../utils/AppError");

const blank = (v) => typeof v !== "string" || v.trim() === "";
const fail = (errors) => new AppError(400, "Validasi gagal", errors);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateId(req, res, next) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return next(new AppError(400, "ID harus bilangan bulat positif"));
  }
  req.params.id = id;
  next();
}

const validateCategory =
  (partial = false) =>
  (req, res, next) => {
    const { name, description } = req.body;
    const errors = [];

    if ((!partial || name !== undefined) && blank(name))
      errors.push("name wajib diisi (string)");
    if (description != null && typeof description !== "string")
      errors.push("description harus string");
    if (partial && Object.keys(req.body).length === 0)
      errors.push("body tidak boleh kosong");

    errors.length ? next(fail(errors)) : next();
  };

// multipart/form-data mengirim semua nilai sebagai string ("25000", "true").
// Fungsi ini mengubahnya ke tipe aslinya agar validasi yang sama berlaku
// untuk JSON maupun form-data.
function coerceMultipartItem(body) {
  const out = { ...body };
  for (const f of ["price", "categoryId"]) {
    if (typeof out[f] === "string" && /^\d+$/.test(out[f].trim()))
      out[f] = Number(out[f]);
  }
  if (out.isAvailable === "true") out.isAvailable = true;
  if (out.isAvailable === "false") out.isAvailable = false;
  return out;
}

const validateItem =
  (partial = false) =>
  (req, res, next) => {
    if (req.is("multipart/form-data")) req.body = coerceMultipartItem(req.body);

    const { name, description, price, isAvailable, categoryId } = req.body;
    const errors = [];
    const need = (field) => !partial || req.body[field] !== undefined;

    if (need("name") && blank(name)) errors.push("name wajib diisi (string)");
    if (need("price") && !(Number.isInteger(price) && price >= 0))
      errors.push("price harus bilangan bulat >= 0");
    if (
      need("categoryId") &&
      !(Number.isInteger(categoryId) && categoryId >= 1)
    )
      errors.push("categoryId harus bilangan bulat >= 1");
    if (description != null && typeof description !== "string")
      errors.push("description harus string");
    if (isAvailable !== undefined && typeof isAvailable !== "boolean")
      errors.push("isAvailable harus boolean");
    // PATCH boleh hanya berisi gambar baru (tanpa field teks)
    if (partial && Object.keys(req.body).length === 0 && !req.file)
      errors.push("body tidak boleh kosong");

    errors.length ? next(fail(errors)) : next();
  };

const validateRegister = (req, res, next) => {
  const { name, email, password } = req.body;
  const errors = [];

  if (blank(email) || !EMAIL_RE.test(email.trim()))
    errors.push("email harus berupa alamat email yang valid");
  if (typeof password !== "string" || password.length < 8)
    errors.push("password minimal 8 karakter");
  else if (password.length > 72)
    errors.push("password maksimal 72 karakter"); // batas bcrypt
  if (name != null && (typeof name !== "string" || name.length > 100))
    errors.push("name harus string (maks 100 karakter)");

  errors.length ? next(fail(errors)) : next();
};

const validateLogin = (req, res, next) => {
  const { email, password } = req.body;
  const errors = [];
  if (blank(email)) errors.push("email wajib diisi");
  if (typeof password !== "string" || password === "")
    errors.push("password wajib diisi");
  errors.length ? next(fail(errors)) : next();
};

module.exports = {
  validateId,
  validateCategory,
  validateItem,
  validateRegister,
  validateLogin,
};
