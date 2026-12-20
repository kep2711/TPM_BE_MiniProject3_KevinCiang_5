const prisma = require("../utils/prismaClient");
const AppError = require("../utils/AppError");
const { success } = require("../utils/response");

exports.getCategories = async (req, res, next) => {
  try {
    const include =
      req.query.withItems === "true"
        ? { items: true }
        : { _count: { select: { items: true } } };
    const categories = await prisma.category.findMany({
      include,
      orderBy: { name: "asc" },
    });
    success(res, categories, "Daftar kategori");
  } catch (err) {
    next(err);
  }
};

exports.getCategoryById = async (req, res, next) => {
  try {
    const category = await prisma.category.findUnique({
      where: { id: req.params.id },
      include: { items: true },
    });
    if (!category) throw new AppError(404, "Kategori tidak ditemukan");
    success(res, category, "Detail kategori");
  } catch (err) {
    next(err);
  }
};

exports.createCategory = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    const category = await prisma.category.create({
      data: { name: name.trim(), description },
    });
    success(res, category, "Kategori berhasil dibuat", 201);
  } catch (err) {
    next(err);
  }
};

exports.updateCategory = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    const category = await prisma.category.update({
      where: { id: req.params.id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(description !== undefined && { description }),
      },
    });
    success(res, category, "Kategori berhasil diperbarui");
  } catch (err) {
    next(err);
  }
};

exports.deleteCategory = async (req, res, next) => {
  try {
    const count = await prisma.item.count({
      where: { categoryId: req.params.id },
    });
    if (count > 0) {
      throw new AppError(
        409,
        `Kategori masih memiliki ${count} item, hapus/pindahkan item terlebih dahulu`,
      );
    }
    await prisma.category.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};
