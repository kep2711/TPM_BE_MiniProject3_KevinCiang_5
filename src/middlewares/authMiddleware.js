const jwt = require("jsonwebtoken");
const prisma = require("../utils/prismaClient");
const AppError = require("../utils/AppError");
const { jwt: jwtConfig } = require("../config/app.config");

/**
 * Memvalidasi header "Authorization: Bearer <token>".
 *  - header hilang / format salah  -> 401 "Token tidak ditemukan"
 *  - token kedaluwarsa             -> 401 "Token kedaluwarsa"
 *  - token rusak / signature salah -> 401 "Token tidak valid"
 * Jika lolos, data user dipasang di req.user.
 */
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header) throw new AppError(401, "Token tidak ditemukan, sertakan header Authorization: Bearer <token>");

    const [scheme, token] = header.split(" ");
    if (scheme !== "Bearer" || !token)
      throw new AppError(401, "Format token salah, gunakan Authorization: Bearer <token>");

    let payload;
    try {
      payload = jwt.verify(token, jwtConfig.secret, { algorithms: ["HS256"] });
    } catch (err) {
      if (err.name === "TokenExpiredError") throw new AppError(401, "Token kedaluwarsa, silakan login ulang");
      throw new AppError(401, "Token tidak valid");
    }

    // Pastikan user masih ada (mis. akun sudah dihapus setelah token dibuat)
    const user = await prisma.user.findUnique({
      where: { id: Number(payload.sub) },
      select: { id: true, email: true, name: true },
    });
    if (!user) throw new AppError(401, "Pengguna untuk token ini tidak ditemukan");

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { authenticate };
