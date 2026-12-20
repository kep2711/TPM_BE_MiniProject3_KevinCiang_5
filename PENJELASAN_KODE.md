# Penjelasan Lengkap Kode - CafeVin API (Mini Project 3)

Dokumen ini menjelaskan **alur request** dan **fungsi setiap file** dalam proyek. Bagian yang berasal dari Week 2 ditandai *(Week 2)*, bagian baru Week 3 ditandai **(BARU)**, dan bagian Week 2 yang dimodifikasi ditandai **(UBAH)**.

---

## Bagian A. Gambaran Besar

### A.1 Siklus hidup sebuah request

```
Client (Postman / Frontend)
   │
   ▼
server.js ── app.listen(port)
   │
   ▼
app.js
   ├─ patch req.body = {}            (Express 5: body bisa undefined)
   ├─ cors()                         (izinkan akses lintas origin)
   ├─ express.json()                 (parse body JSON)
   ├─ /uploads  -> express.static    (sajikan gambar)
   ├─ /api      -> routes/index.js   (router utama)
   │        ├─ /auth        -> authRoutes
   │        ├─ /categories  -> categoryRoutes
   │        └─ /items       -> itemRoutes
   ├─ notFound                       (404 jika tidak ada route cocok)
   └─ errorHandler                   (SATU pintu semua error)
```

Pola pentingnya: setiap controller membungkus logikanya dengan `try { ... } catch (err) { next(err) }`. Semua error (validasi, 401, 403, error database, error Multer) dikumpulkan di **`errorHandler`** sehingga format error seragam dan pembersihan file dilakukan di satu tempat.

### A.2 Urutan middleware pada route yang dilindungi

Contoh `POST /api/items`:

```
authenticate -> uploadImage -> validateItem(false) -> createItem
```

1. **authenticate**: cek token JWT. Tanpa token yang sah, request berhenti di sini (401) sebelum file apa pun disimpan.
2. **uploadImage**: Multer membaca `multipart/form-data`, menyimpan gambar ke `uploads/`, mengisi `req.file` dan `req.body`.
3. **validateItem**: mengubah string form-data ke tipe asli lalu memvalidasi.
4. **createItem**: menyimpan ke database.

Jika langkah 3 atau 4 gagal, file dari langkah 2 sudah ada di disk. Karena itu `errorHandler` menghapusnya (lihat C.4).

### A.3 Model data (relasi 1-to-N)

```
User (1) ────< Item (N) >──── (1) Category
```

- Satu `User` memiliki banyak `Item` (`Item.userId` -> `User.id`, `onDelete: Cascade`: jika user dihapus, itemnya ikut terhapus).
- Satu `Category` memiliki banyak `Item` (`onDelete: Restrict`: kategori tidak bisa dihapus selama masih punya item).

---

## Bagian B. Database & Seed

### B.1 `prisma/schema.prisma` **(UBAH)**

Mendefinisikan tabel dan relasi untuk Prisma.

- `generator client`: menghasilkan Prisma Client (`@prisma/client`) yang dipakai di kode.
- `datasource db`: MySQL, alamat dari `env("DATABASE_URL")`.
- **`model User` (BARU)** -> tabel `users`
  - `id` (PK auto increment), `name` (opsional), `email` (`@unique`, tidak boleh kembar), `password` (berisi **hash bcrypt**, bukan teks asli), `createdAt`, `updatedAt` (`@updatedAt` otomatis diperbarui Prisma), dan `items Item[]` (sisi "banyak" dari relasi).
- **`model Category`** *(Week 2)* -> tabel `categories`: `name` unik, `description` teks panjang.
- **`model Item`** -> tabel `items`
  - Field Week 2: `name`, `description`, `price`, `imageUrl` (kini diisi **path file upload**, mis. `/uploads/1700-uuid.png`), `isAvailable`, `categoryId`.
  - **Baru:** `userId` + relasi `user User @relation(... onDelete: Cascade)` dan `@@index([userId])` untuk mempercepat pencarian "item milik user".
  - `@map(...)` / `@@map(...)` memetakan nama field camelCase ke kolom snake_case di MySQL.

### B.2 `prisma/migrations/20261219000000_init/migration.sql` **(UBAH)**

SQL yang membuat tiga tabel (`users`, `categories`, `items`), indeks, dan foreign key. Dijalankan oleh `prisma migrate`. `migration_lock.toml` mengunci provider ke `mysql`.

### B.3 `prisma/seed.js` **(UBAH)**

Skrip data awal (`npm run seed`):

1. Menghapus data lama berurutan: `item` -> `category` -> `user` (urutan penting karena foreign key).
2. Mereset `AUTO_INCREMENT` ketiga tabel ke 1.
3. **Membuat user demo** `admin@cafevin.test` dengan password `password123` yang di-hash bcrypt.
4. Membuat 5 kategori beserta 5 item masing-masing. Tiap item diberi `userId` milik user demo, dan `imageUrl` berupa URL placeholder eksternal (`placehold.co`).
5. `main().catch(...).finally(prisma.$disconnect)` memastikan koneksi ditutup dan exit code non-zero saat gagal.

---

## Bagian C. Inti Aplikasi

### C.1 `server.js` *(Week 2)*
Entry point. Mengimpor `app` dan `port`, lalu `app.listen(port)`. Dipisah dari `app.js` supaya `app` bisa diuji tanpa membuka port.

### C.2 `app.js` **(UBAH)**
Merakit aplikasi Express, berurutan:

| Baris | Fungsi |
|---|---|
| middleware `req.body = req.body \|\| {}` | Di Express 5, `req.body` bisa `undefined` bila request tidak punya body. Tanpa ini, `const { email } = req.body` akan crash. |
| `cors({ origin })` | Mengizinkan akses dari origin di `CORS_ORIGIN`. |
| `express.json()` | Mengubah body JSON menjadi objek di `req.body`. |
| `express.static(uploadDir)` **(BARU)** | Menyajikan file di folder `uploads/` pada URL `/uploads/...`. Header `X-Content-Type-Options: nosniff` mencegah browser menebak tipe file. |
| `app.use("/api", routes)` | Semua endpoint API. |
| `notFound`, `errorHandler` | Penangkap 404 dan error. Harus paling akhir. |

### C.3 `src/config/app.config.js` **(UBAH)**
Satu-satunya tempat membaca `process.env`. Memuat `dotenv`, lalu:

- **Fail-fast:** jika `JWT_SECRET` kosong, langsung `throw Error`. Lebih aman server tidak jalan daripada jalan dengan secret kosong.
- Mengekspor: `port`, `corsOrigin`, `pagination`, `jwt` (`secret`, `expiresIn`), `bcryptRounds` (10), `uploadDir` (path absolut ke `uploads/`), `uploadUrlPrefix` (`/uploads`), `maxUploadSize` (2 MB), `authRateLimit` (default 10 percobaan / 15 menit), dan `mail` (host, port, user, pass, from).

### C.4 `src/middlewares/errorHandler.js` **(UBAH)**

**`notFound`**: membuat `AppError(404)` untuk route yang tidak ada lalu meneruskannya ke `errorHandler`.

**`errorHandler(err, req, res, next)`**: satu pintu semua error.

1. **Cleanup file (BARU):** `if (req.file) await deleteUploadedFile(req.file)`. Jika request gagal tetapi Multer sudah menyimpan file, file dihapus. Ini yang memenuhi syarat *"hapus file yang baru diunggah jika query database gagal"*. Karena tanpa pengecualian, ini juga mencakup gagal validasi, kategori tidak ada, dan 403.
2. Mengambil `status`, `message`, `details` dari error (default 500).
3. Menerjemahkan error Prisma: `P2025` -> 404, `P2002` (unik) -> 409, `P2003` (foreign key) -> 409. JSON rusak (`entity.parse.failed`) -> 400. **Error Multer lain -> 400 (BARU).**
4. Menjaga `status` tetap angka 400-599.
5. Untuk status >= 500, detail asli hanya ditulis ke log server; klien menerima pesan generik (tidak membocorkan internal).
6. Mengirim `{ success:false, message, errors? }`.

### C.5 `src/middlewares/validator.js` **(UBAH)**

Berisi middleware validasi. Gagal -> `AppError(400, "Validasi gagal", [daftar pesan])`.

- `validateId` *(Week 2)*: memastikan `:id` bilangan bulat positif, lalu mengubahnya jadi angka di `req.params.id`.
- `validateCategory(partial)` *(Week 2)*: `partial=false` untuk POST/PUT (name wajib), `partial=true` untuk PATCH (name opsional tetapi body tidak boleh kosong).
- **`coerceMultipartItem` (BARU)**: `multipart/form-data` mengirim semua nilai sebagai string. Fungsi ini mengubah `"25000"` -> `25000`, dan `"true"/"false"` -> boolean, hanya untuk `price`, `categoryId`, `isAvailable`. Dengan begitu aturan validasi yang sama berlaku untuk JSON dan form-data.
- `validateItem(partial)` **(UBAH)**: memanggil `coerceMultipartItem` bila request multipart, lalu memeriksa `name`, `price` (integer >= 0), `categoryId` (integer >= 1), `description`, `isAvailable`. Perubahan: `imageUrl` **tidak lagi divalidasi** karena client tidak boleh menentukannya; dan untuk PATCH, body kosong diperbolehkan bila ada `req.file` (hanya ganti gambar).
- **`validateRegister` (BARU)**: email valid (regex), password 8 sampai 72 karakter (72 = batas aman bcrypt), name opsional (maks 100).
- **`validateLogin` (BARU)**: email dan password wajib terisi.

### C.6 Utilitas *(Week 2)*

| File | Fungsi |
|---|---|
| `utils/AppError.js` | Kelas error dengan `status` (kode HTTP) dan `details`. Dilempar controller lalu ditangkap `errorHandler`. |
| `utils/response.js` | `success(res, data, message, status, metadata)` mengirim format respons sukses seragam. |
| `utils/pagination.js` | `parsePaging(query)` menghitung `page`, `pageSize` (dibatasi 1 sampai 50), dan `skip`. `buildMetadata(total, page, pageSize)` menghasilkan `{ total, page, pageSize, totalPages }`. |
| `utils/prismaClient.js` | Satu instance `PrismaClient` yang dipakai bersama (menghindari banyak koneksi). |

### C.7 `src/utils/fileHelper.js` **(BARU)**

Tiga fungsi untuk siklus file. Semuanya **tidak pernah melempar error** (kegagalan hapus file tidak boleh menggagalkan request).

- `deleteUploadedFile(file)`: menghapus file dari objek `req.file` Multer (`file.path`) dengan `fs.unlink`. Error `ENOENT` (file sudah tidak ada) diabaikan.
- `deleteStoredImage(imageUrl)`: menghapus file berdasarkan nilai `imageUrl` di database. Dua pengaman: (1) hanya bila diawali `/uploads/`, sehingga URL eksternal hasil seed (`https://placehold.co/...`) dilewati; (2) memakai `path.basename` sehingga nilai seperti `/uploads/../../etc/x` tidak bisa keluar dari folder `uploads/` (anti path traversal).
- `toImageUrl(file)`: mengubah nama file menjadi path yang disimpan ke database, yaitu `/uploads/<filename>`.

---

## Bagian D. Autentikasi & Otorisasi

### D.1 `src/controllers/authController.js` **(BARU)**

**`publicUser(user)`**: hanya mengambil `id, name, email, createdAt`. Dipakai di semua respons supaya field `password` tidak pernah keluar.

**`DUMMY_HASH`**: hash bcrypt palsu yang dibuat saat file dimuat. Dipakai saat login dengan email tak terdaftar agar waktu proses tetap sama dengan email terdaftar, sehingga penyerang tidak bisa menebak email mana yang ada lewat perbedaan waktu (*timing attack*).

**`register`** - alur:
1. Email di-`trim` dan di-lowercase (sehingga `A@x.com` dan `a@x.com` dianggap sama).
2. Cek email sudah ada -> `409 Email sudah terdaftar`. (Jika dua request datang bersamaan, constraint unik database melempar `P2002` yang juga dipetakan ke 409.)
3. `bcrypt.hash(password, 10)`: password diacak satu arah dengan salt.
4. `prisma.user.create` menyimpan **hash**, bukan password asli.
5. `sendWelcomeEmail(user)` dipanggil **tanpa `await`** (fire-and-forget): respons tidak menunggu SMTP, dan karena fungsi itu menangkap error sendiri, tidak ada *unhandled rejection*.
6. Respons `201` berisi data publik user.

**`login`** - alur:
1. Cari user dari email (lowercase).
2. `bcrypt.compare(passwordInput, hashTersimpan)`; bila user tidak ada, dibandingkan dengan `DUMMY_HASH`.
3. Bila user tidak ada **atau** password salah -> `401 Email atau password salah` (pesan sengaja sama).
4. `jwt.sign({ email }, secret, { subject: String(user.id), algorithm: "HS256", expiresIn })` membuat token. ID user disimpan di klaim standar `sub`.
5. Respons `200`: `{ token, tokenType: "Bearer", user }`.

**`me`**: contoh protected route; mengembalikan `req.user` yang diisi middleware autentikasi.

### D.2 `src/middlewares/authMiddleware.js` **(BARU)** - fungsi `authenticate`

Memeriksa header `Authorization: Bearer <token>` dan membedakan penyebab error:

| Kondisi | Respons |
|---|---|
| Header tidak ada | 401 "Token tidak ditemukan..." |
| Bukan format `Bearer <token>` | 401 "Format token salah..." |
| `TokenExpiredError` | 401 "Token kedaluwarsa, silakan login ulang" |
| Error JWT lain (rusak, signature salah, `alg: none`) | 401 "Token tidak valid" |
| Token sah tetapi user sudah dihapus | 401 "Pengguna untuk token ini tidak ditemukan" |

Detail:
- `jwt.verify(token, secret, { algorithms: ["HS256"] })` mengunci algoritma, sehingga token berjenis `alg: none` ditolak.
- Setelah token sah, user dicari di database (`select id, email, name`). Hasilnya disimpan di `req.user`, dipakai controller sebagai identitas pemilik. Password tidak pernah ikut terambil.

### D.3 `src/middlewares/rateLimiter.js` **(BARU)** - `authLimiter`

Memakai `express-rate-limit`:
- `windowMs` + `limit`: default 10 percobaan per 15 menit per IP.
- `skipSuccessfulRequests: true`: **hanya percobaan gagal (status >= 400) yang dihitung**, jadi pengguna sah yang login benar tidak terkena batas, sedangkan penebak password cepat terblokir.
- `standardHeaders: "draft-7"`: mengirim header `RateLimit-*` dan `Retry-After`.
- `handler`: saat melewati batas, meneruskan `AppError(429)` ke `errorHandler` agar format JSON konsisten.

Penghitung disimpan di memori proses (hilang saat server restart).

### D.4 `src/routes/authRoutes.js` **(BARU)**

```
POST /register -> authLimiter -> validateRegister -> register
POST /login    -> authLimiter -> validateLogin    -> login
GET  /me       -> authenticate                    -> me
```
`authLimiter` ditaruh **pertama** agar request berlebih ditolak sebelum memproses validasi atau bcrypt (yang berat di CPU).

### D.5 Ownership - di `itemController.js`

Fungsi `findOwnedItem(id, userId)`:
1. `findUnique` item -> tidak ada: **404**.
2. `item.userId !== userId` -> **403 Forbidden**.
3. Jika lolos, mengembalikan item (dipakai juga untuk membaca `imageUrl` lama).

Dipanggil di awal `updateItem` dan `deleteItem`. Karena `userId` di database tidak pernah diubah oleh API, pemeriksaan ini aman.

---

## Bagian E. Upload File (Multer)

### E.1 `src/config/multer.js` **(BARU)**

- `ALLOWED_TYPES`: peta MIME -> ekstensi (`jpeg->.jpg`, `png`, `webp`, `gif`). Ekstensi dipilih dari MIME, **bukan** dari nama file asli milik user.
- `fs.mkdirSync(uploadDir, { recursive: true })`: membuat folder `uploads/` jika belum ada.
- `storage = multer.diskStorage`: `destination` = `uploadDir`; `filename` = `<timestamp>-<uuid>.<ext>` (acak, tidak bisa bentrok/ditebak).
- `fileFilter`: hanya menerima MIME di `ALLOWED_TYPES`; selain itu `AppError(400)`.
- `limits`: `fileSize` 2 MB, `files: 1`.
- Mengekspor instance `upload` dan `ALLOWED_TYPES`.

### E.2 `src/middlewares/upload.js` **(BARU)**

**`hasValidSignature(file)`** membaca 12 byte pertama file di disk dan mencocokkan dengan "magic bytes" format yang diklaim:
- JPEG: `FF D8 FF`; PNG: `89 50 4E 47 0D 0A 1A 0A`; GIF: `GIF87a`/`GIF89a`; WEBP: `RIFF....WEBP`.

Ini menolak file teks yang hanya dinamai `.png` atau dikirim dengan `Content-Type` palsu (MIME dari client bisa dipalsukan).

**`uploadImage(req, res, next)`** membungkus `upload.single("image")`:
- `LIMIT_FILE_SIZE` -> **413** "Ukuran gambar terlalu besar".
- `LIMIT_UNEXPECTED_FILE` (nama field salah / lebih dari satu file) -> 400.
- Error Multer lain -> 400; error biasa diteruskan.
- Jika tidak ada file (`!req.file`) langsung `next()`: gambar bersifat **opsional**.
- Jika ada file, signature diperiksa; gagal -> file dihapus, `req.file = undefined`, lalu 400 "Isi file bukan gambar yang valid".

---

## Bagian F. Email (Nodemailer + Mailtrap)

### F.1 `src/config/mailer.js` **(BARU)**

- `isConfigured`: true bila `MAIL_HOST`, `MAIL_USER`, `MAIL_PASS` terisi.
- `transporter`: dibuat sekali via `nodemailer.createTransport` dengan host/port/auth dari `.env`, plus `connectionTimeout`, `greetingTimeout`, `socketTimeout` agar koneksi macet tidak menggantung.
- `escapeHtml`: mengganti `& < > " '` agar nama user seperti `<script>` tidak menjadi HTML di isi email.
- **`sendWelcomeEmail(user)`**:
  - Jika transporter tidak terkonfigurasi: log peringatan, `return false`.
  - Mengirim email (versi `text` dan `html`) ke `user.email`.
  - **Seluruh proses dibungkus `try/catch`**: bila Mailtrap down atau kredensial salah, error hanya dicatat dan fungsi mengembalikan `false`. Ini memenuhi syarat *aplikasi tidak boleh crash jika email sandbox terganggu*.

---

## Bagian G. Item & Kategori

### G.1 `src/controllers/itemController.js` **(UBAH)**

Konstanta:
- `SORT_FIELDS`: kolom yang boleh dipakai sorting (`name`, `price`, `createdAt`), mencegah sorting ke kolom sembarang.
- `FIELDS`: kolom yang boleh diisi dari body. `imageUrl` **dikeluarkan** (client tidak bisa menyuntikkan path sendiri), dan `userId` tidak ada di sini (pemilik tidak boleh dikirim client).
- `INCLUDE`: relasi yang ikut dimuat: `category` dan `user` dengan `select: { id, name }` (password tidak ikut).
- `pick(body)`: menyalin hanya field di `FIELDS` yang bernilai `!== undefined`.

Fungsi pendukung:
- `ensureCategory(categoryId)`: memastikan kategori ada, jika tidak `400`.
- `findOwnedItem(id, userId)`: lihat D.5.
- `listItems(req, res, ownerId)`: logika daftar item bersama. Membaca `search`, `categoryId`, `sortBy`, `sortOrder`, `page`, `pageSize`; membangun `where` (pencarian `contains` pada nama/deskripsi, filter kategori, dan **filter pemilik bila `ownerId` diberikan**); menjalankan `findMany` dan `count` paralel lewat `Promise.all`; mengirim data + metadata pagination.

Handler:

| Handler | Cara kerja |
|---|---|
| `getItems` | Memanggil `listItems(..., null)`: semua item (publik). |
| `getMyItems` **(BARU)** | `listItems(..., req.user.id)`: hanya item milik user login. |
| `getItemById` | `findUnique` + `INCLUDE`; tidak ada -> 404. |
| `createItem` **(UBAH)** | (1) `ensureCategory`; (2) `prisma.item.create` dengan `pick(body)`, nama di-trim, **`userId: req.user.id`**, dan `imageUrl` bila ada `req.file`. Jika langkah apa pun gagal, `errorHandler` menghapus file yang baru diunggah. |
| `updateItem` **(UBAH)** | (1) `findOwnedItem` (404/403); (2) validasi kategori bila dikirim; (3) susun `data`, bila ada `req.file` set `imageUrl` baru; (4) `prisma.item.update`; (5) **hanya setelah update sukses**, `deleteStoredImage(existing.imageUrl)` menghapus gambar lama. Bila update gagal, gambar lama tetap utuh dan file baru dihapus oleh `errorHandler`. |
| `deleteItem` **(UBAH)** | (1) `findOwnedItem`; (2) `prisma.item.delete`; (3) hapus file gambarnya; (4) respons `204`. |

**Ringkasan siklus file:**

| Peristiwa | Yang terjadi pada file |
|---|---|
| Create sukses | File baru tersimpan, path masuk database |
| Create gagal (validasi/DB) | File baru dihapus (`errorHandler`) |
| Update dengan gambar baru, sukses | File lama dihapus setelah DB berhasil diperbarui |
| Update gagal / 403 | File baru dihapus, file lama tetap |
| Delete sukses | File gambar ikut dihapus |

### G.2 `src/routes/itemRoutes.js` **(UBAH)**

```
GET    /          -> getItems                       (publik)
GET    /me        -> authenticate -> getMyItems
GET    /:id       -> validateId -> getItemById      (publik)
POST   /          -> authenticate -> uploadImage -> validateItem(false) -> createItem
PUT    /:id       -> authenticate -> validateId -> uploadImage -> validateItem(false) -> updateItem
PATCH  /:id       -> authenticate -> validateId -> uploadImage -> validateItem(true)  -> updateItem
DELETE /:id       -> authenticate -> validateId -> deleteItem
```
`/me` sengaja **di atas** `/:id`; jika terbalik, kata "me" dianggap sebagai ID dan ditolak `validateId`. `authenticate` selalu pertama agar file tidak disimpan untuk request yang tidak berhak.

### G.3 Kategori *(Week 2, route di-UBAH)*

- `controllers/categoryController.js` tidak berubah: `getCategories` (dengan `withItems=true` opsional atau `_count`), `getCategoryById`, `createCategory`, `updateCategory` (dipakai PUT dan PATCH), `deleteCategory` (menolak 409 bila masih punya item).
- `routes/categoryRoutes.js`: operasi tulis (`POST/PUT/PATCH/DELETE`) kini diberi `authenticate`. `GET` tetap publik.

### G.4 `src/routes/index.js` **(UBAH)**
Menyatukan router: `/health`, `/auth` **(BARU)**, `/categories`, `/items`.

---

## Bagian H. Skenario Alur Lengkap

**1. Registrasi**
`POST /api/auth/register` -> limiter -> validateRegister -> cek email -> bcrypt.hash -> simpan -> kirim welcome email di latar belakang -> 201.

**2. Login**
`POST /api/auth/login` -> limiter -> validateLogin -> cari user -> bcrypt.compare -> `jwt.sign` -> 200 + token.

**3. Mengakses protected route**
Client mengirim `Authorization: Bearer <token>` -> `authenticate` memverifikasi token dan mengisi `req.user` -> controller berjalan.

**4. Upload item dengan gambar**
`POST /api/items` (form-data) -> authenticate -> Multer menyimpan file -> cek magic bytes -> validasi -> cek kategori -> simpan item dengan `userId` dan `imageUrl` -> 201. Gambar dapat dibuka di `/uploads/<nama>`.

**5. User lain mencoba mengubah item (ownership)**
`PUT /api/items/5` oleh User B -> authenticate (B) -> Multer menyimpan file (jika ada) -> validasi -> `findOwnedItem` menemukan `userId` milik A -> `AppError 403` -> `errorHandler` menghapus file yang terlanjur diunggah -> 403.

**6. Pemilik mengganti gambar**
`PATCH /api/items/5` + file baru oleh A -> `findOwnedItem` lolos -> update DB dengan path baru -> gambar lama dihapus -> 200.

**7. Brute force**
Percobaan login gagal ke-11 dari IP yang sama dalam 15 menit -> `authLimiter` -> 429 + `Retry-After`.

---

## Bagian I. Cara Menguji Ownership Secara Manual

1. Register dan login sebagai **User A**; buat item -> simpan `id` item.
2. Register dan login sebagai **User B**.
3. Dengan token B: `PATCH /api/items/<id item A>` -> harus **403**.
4. Dengan token B: `DELETE /api/items/<id item A>` -> harus **403**.
5. Dengan token A: `DELETE` item yang sama -> **204**.

Seluruh skenario di atas sudah otomatis ada di `postman_collection.json`.
