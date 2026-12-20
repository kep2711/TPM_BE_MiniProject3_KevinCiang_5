const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const prisma = require("../utils/prismaClient");
const AppError = require("../utils/AppError");
const { success } = require("../utils/response");
const { sendWelcomeEmail } = require("../config/mailer");
const { jwt: jwtConfig, bcryptRounds } = require("../config/app.config");

const publicUser = ({ id, name, email, createdAt }) => ({
  id,
  name,
  email,
  createdAt,
});

// Hash palsu untuk menyamakan waktu respons saat email tidak ditemukan,
// sehingga penyerang tidak bisa menebak email mana yang terdaftar.
const DUMMY_HASH = bcrypt.hashSync("dummy-password", bcryptRounds);

exports.register = async (req, res, next) => {
  try {
    const { name, password } = req.body;
    const email = req.body.email.trim().toLowerCase();

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) throw new AppError(409, "Email sudah terdaftar");

    const hashed = await bcrypt.hash(password, bcryptRounds);
    const user = await prisma.user.create({
      data: { email, password: hashed, name: name?.trim() || null },
    });

    // Fire-and-forget: tidak ditunggu agar respons cepat, dan sendWelcomeEmail
    // sudah menangkap errornya sendiri, jadi registrasi tidak pernah gagal karena email.
    sendWelcomeEmail(user);

    success(res, publicUser(user), "Registrasi berhasil", 201);
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const email = req.body.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });

    const valid = await bcrypt.compare(
      req.body.password,
      user ? user.password : DUMMY_HASH,
    );
    // Pesan sengaja sama untuk "email tidak ada" dan "password salah"
    if (!user || !valid) throw new AppError(401, "Email atau password salah");

    const token = jwt.sign({ email: user.email }, jwtConfig.secret, {
      subject: String(user.id),
      algorithm: "HS256",
      expiresIn: jwtConfig.expiresIn,
    });

    success(res, { token, tokenType: "Bearer", user: publicUser(user) }, "Login berhasil");
  } catch (err) {
    next(err);
  }
};

// Contoh protected route: mengembalikan profil user dari token
exports.me = (req, res) => success(res, req.user, "Profil pengguna");
