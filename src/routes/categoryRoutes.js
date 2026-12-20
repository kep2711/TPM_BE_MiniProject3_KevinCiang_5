const router = require("express").Router();
const c = require("../controllers/categoryController");
const { authenticate } = require("../middlewares/authMiddleware");
const { validateId, validateCategory } = require("../middlewares/validator");

router.get("/", c.getCategories);
router.get("/:id", validateId, c.getCategoryById);
router.post("/", authenticate, validateCategory(false), c.createCategory);
router.put("/:id", authenticate, validateId, validateCategory(false), c.updateCategory);
router.patch("/:id", authenticate, validateId, validateCategory(true), c.updateCategory);
router.delete("/:id", authenticate, validateId, c.deleteCategory);

module.exports = router;
