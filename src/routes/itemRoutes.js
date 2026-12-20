const router = require("express").Router();
const c = require("../controllers/itemController");
const { authenticate } = require("../middlewares/authMiddleware");
const { uploadImage } = require("../middlewares/upload");
const { validateId, validateItem } = require("../middlewares/validator");

// Publik (tanpa token)
router.get("/", c.getItems);
// "/me" harus sebelum "/:id" agar tidak dianggap sebagai id
router.get("/me", authenticate, c.getMyItems);
router.get("/:id", validateId, c.getItemById);

// Protected. Urutan: cek token -> terima file -> validasi body -> controller
router.post("/", authenticate, uploadImage, validateItem(false), c.createItem);
router.put("/:id", authenticate, validateId, uploadImage, validateItem(false), c.updateItem);
router.patch("/:id", authenticate, validateId, uploadImage, validateItem(true), c.updateItem);
router.delete("/:id", authenticate, validateId, c.deleteItem);

module.exports = router;
