const prisma = require('../../config/prisma');
const { seedUsers } = require('./01_users.seed');
const { seedConcerts } = require('./02_concerts.seed');

async function main() {
  console.log('🌱 Bắt đầu quá trình nạp dữ liệu (Seeding) bằng Prisma...');

  // Xóa dữ liệu cũ theo thứ tự (từ bảng con đến bảng cha)
  await prisma.check_in_sync.deleteMany();
  await prisma.tickets.deleteMany();
  await prisma.order_items.deleteMany();
  await prisma.transactions.deleteMany();
  await prisma.orders.deleteMany();
  await prisma.checker_assignments.deleteMany();
  await prisma.event_metrics.deleteMany();
  await prisma.guest_list.deleteMany();
  await prisma.reviews.deleteMany();
  await prisma.ticket_types.deleteMany();
  await prisma.concerts.deleteMany();
  await prisma.users.deleteMany();

  console.log('🗑️  Đã xóa sạch dữ liệu cũ.');

  const users = await seedUsers(prisma);
  const concerts = await seedConcerts(prisma, users.admin, users.organizer);

  console.log('✅ Hoàn tất nạp dữ liệu mẫu!');
}

main()
  .catch((e) => {
    console.error('❌ Lỗi chạy seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
