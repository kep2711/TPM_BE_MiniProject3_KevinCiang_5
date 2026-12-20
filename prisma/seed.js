const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const prisma = new PrismaClient();

const img = (t) => `https://placehold.co/400x300?text=${encodeURIComponent(t)}`;

const data = [
  { name: 'Coffee', description: 'Minuman berbasis kopi', items: [
    ['Americano', 'Espresso dengan air panas', 25000],
    ['Cappuccino', 'Espresso, susu, dan foam', 30000],
    ['Latte', 'Espresso dengan banyak susu', 32000],
    ['Espresso', 'Kopi pekat satu shot', 20000],
    ['Mocha', 'Kopi dengan coklat', 34000],
  ] },
  { name: 'Tea', description: 'Aneka teh', items: [
    ['Green Tea', 'Teh hijau segar', 22000],
    ['Lemon Tea', 'Teh dengan lemon', 20000],
    ['Thai Tea', 'Teh susu khas Thailand', 24000],
    ['Jasmine Tea', 'Teh melati harum', 21000],
    ['Matcha Latte', 'Matcha dengan susu', 33000],
  ] },
  { name: 'Pastry', description: 'Roti dan kue kering', items: [
    ['Croissant', 'Pastry berlapis mentega', 28000],
    ['Cinnamon Roll', 'Roti kayu manis', 27000],
    ['Donut', 'Donat gula halus', 15000],
    ['Muffin', 'Muffin blueberry', 22000],
    ['Bagel', 'Bagel dengan cream cheese', 30000],
  ] },
  { name: 'Dessert', description: 'Makanan penutup', items: [
    ['Chocolate Cake', 'Kue coklat berlapis', 38000],
    ['Cheesecake', 'Cheesecake lembut', 40000],
    ['Tiramisu', 'Dessert kopi Italia', 42000],
    ['Pudding', 'Puding karamel', 18000],
    ['Brownies', 'Brownies panggang', 25000],
  ] },
  { name: 'Snack', description: 'Camilan ringan', items: [
    ['French Fries', 'Kentang goreng renyah', 22000],
    ['Chicken Wings', 'Sayap ayam goreng', 35000],
    ['Nachos', 'Nachos dengan keju', 30000],
    ['Sandwich', 'Sandwich isi ayam', 32000],
    ['Onion Rings', 'Bawang bombay goreng', 20000],
  ] },
];

async function main() {
  await prisma.item.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();
  await prisma.$executeRawUnsafe('ALTER TABLE items AUTO_INCREMENT = 1');
  await prisma.$executeRawUnsafe('ALTER TABLE categories AUTO_INCREMENT = 1');
  await prisma.$executeRawUnsafe('ALTER TABLE users AUTO_INCREMENT = 1');

  // Semua item seed dimiliki satu user demo
  const owner = await prisma.user.create({
    data: {
      name: 'Admin CafeVin',
      email: 'admin@cafevin.test',
      password: await bcrypt.hash('password123', 10),
    },
  });

  for (const c of data) {
    await prisma.category.create({
      data: {
        name: c.name,
        description: c.description,
        items: {
          create: c.items.map(([name, description, price]) => ({
            name, description, price, imageUrl: img(name), userId: owner.id,
          })),
        },
      },
    });
  }
  const cats = await prisma.category.count();
  const items = await prisma.item.count();
  console.log(`Seed selesai: 1 user, ${cats} kategori, ${items} item`);
  console.log('Akun demo -> email: admin@cafevin.test | password: password123');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());