const prisma = require("../utils/prismaClient");
const AppError = require("../utils/AppError");
const { success } = require("../utils/response");
const { parsePaging, buildMetadata } = require("../utils/pagination");
const { deleteStoredImage, toImageUrl } = require("../utils/fileHelper");

const SORT_FIELDS = ["name", "price", "createdAt"];
// imageUrl TIDAK boleh diisi langsung oleh client; nilainya hanya berasal dari file upload.
const FIELDS = ["name", "description", "price", "isAvailable", "categoryId"];

// Relasi yang ikut dikirim. User hanya id & name (password tidak boleh bocor).
const INCLUDE = {
  category: true,
  user: { select: { id: true, name: true } },
};

const pick = (body) =>
  Object.fromEntries(
    FIELDS.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]),
  );

async function ensureCategory(categoryId) {
  const category = await prisma.category.findUnique({
    where: { id: categoryId },
  });
  if (!category)
    throw new AppError(400, `Kategori dengan id ${categoryId} tidak ditemukan`);
}

// Ambil item lalu pastikan milik user yang sedang login.
//   tidak ada -> 404, milik orang lain -> 403
async function findOwnedItem(id, userId) {
  const item = await prisma.item.findUnique({ where: { id } });
  if (!item) throw new AppError(404, "Item tidak ditemukan");
  if (item.userId !== userId)
    throw new AppError(403, "Anda tidak berhak mengubah atau menghapus item milik pengguna lain");
  return item;
}

// Logika daftar item dipakai bersama oleh getItems (publik) dan getMyItems.
async function listItems(req, res, ownerId) {
  const { search, categoryId, sortBy, sortOrder } = req.query;
  const { page, pageSize, skip } = parsePaging(req.query);

  if (
    categoryId !== undefined &&
    !(Number.isInteger(Number(categoryId)) && Number(categoryId) >= 1)
  ) {
    throw new AppError(400, "categoryId harus bilangan bulat positif");
  }

  const where = {
    ...(search && {
      OR: [
        { name: { contains: search } },
        { description: { contains: search } },
      ],
    }),
    ...(categoryId && { categoryId: Number(categoryId) }),
    ...(ownerId && { userId: ownerId }),
  };
  const orderBy = {
    [SORT_FIELDS.includes(sortBy) ? sortBy : "name"]:
      sortOrder === "desc" ? "desc" : "asc",
  };

  const [items, total] = await Promise.all([
    prisma.item.findMany({ where, orderBy, skip, take: pageSize, include: INCLUDE }),
    prisma.item.count({ where }),
  ]);

  success(res, items, "Daftar item", 200, buildMetadata(total, page, pageSize));
}

exports.getItems = async (req, res, next) => {
  try {
    await listItems(req, res, null);
  } catch (err) {
    next(err);
  }
};

exports.getMyItems = async (req, res, next) => {
  try {
    await listItems(req, res, req.user.id);
  } catch (err) {
    next(err);
  }
};

exports.getItemById = async (req, res, next) => {
  try {
    const item = await prisma.item.findUnique({
      where: { id: req.params.id },
      include: INCLUDE,
    });
    if (!item) throw new AppError(404, "Item tidak ditemukan");
    success(res, item, "Detail item");
  } catch (err) {
    next(err);
  }
};

exports.createItem = async (req, res, next) => {
  try {
    await ensureCategory(req.body.categoryId);
    const item = await prisma.item.create({
      data: {
        ...pick(req.body),
        name: req.body.name.trim(),
        userId: req.user.id, // pemilik = user yang login, bukan dari body
        ...(req.file && { imageUrl: toImageUrl(req.file) }),
      },
      include: INCLUDE,
    });
    success(res, item, "Item berhasil dibuat", 201);
  } catch (err) {
    // Jika error, file yang baru diunggah dihapus oleh errorHandler (req.file).
    next(err);
  }
};

exports.updateItem = async (req, res, next) => {
  try {
    const existing = await findOwnedItem(req.params.id, req.user.id);

    if (req.body.categoryId !== undefined)
      await ensureCategory(req.body.categoryId);
    const data = pick(req.body);
    if (data.name) data.name = data.name.trim();
    if (req.file) data.imageUrl = toImageUrl(req.file);

    const item = await prisma.item.update({
      where: { id: req.params.id },
      data,
      include: INCLUDE,
    });

    // Update DB sukses -> baru aman menghapus gambar lama.
    if (req.file) await deleteStoredImage(existing.imageUrl);

    success(res, item, "Item berhasil diperbarui");
  } catch (err) {
    next(err);
  }
};

exports.deleteItem = async (req, res, next) => {
  try {
    const existing = await findOwnedItem(req.params.id, req.user.id);
    await prisma.item.delete({ where: { id: req.params.id } });
    await deleteStoredImage(existing.imageUrl);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
};
