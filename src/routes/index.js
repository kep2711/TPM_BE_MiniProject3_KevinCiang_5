const router = require("express").Router();

router.get("/health", (req, res) =>
  res.json({ success: true, message: "API berjalan" }),
);
router.use("/auth", require("./authRoutes"));
router.use("/categories", require("./categoryRoutes"));
router.use("/items", require("./itemRoutes"));

module.exports = router;
