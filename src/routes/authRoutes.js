const router = require("express").Router();
const c = require("../controllers/authController");
const { authLimiter } = require("../middlewares/rateLimiter");
const { authenticate } = require("../middlewares/authMiddleware");
const { validateRegister, validateLogin } = require("../middlewares/validator");

router.post("/register", authLimiter, validateRegister, c.register);
router.post("/login", authLimiter, validateLogin, c.login);
router.get("/me", authenticate, c.me);

module.exports = router;
