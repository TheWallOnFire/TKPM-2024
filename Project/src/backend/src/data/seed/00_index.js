const prisma = require('../../config/prisma');
const { redis } = require('../../config/redis');
const { seedUsers } = require('./01_users.seed');
const { seedUserProfiles } = require('./02_user_profiles.seed');
const { seedUserAddresses } = require('./03_user_addresses.seed');
const { seedVenues } = require('./04_venues.seed');
const { seedGenres } = require('./05_genres.seed');
const { seedArtists } = require('./06_artists.seed');
const { seedConcerts } = require('./07_concerts.seed');
const { seedConcertGenres } = require('./08_concert_genres.seed');
const { seedConcertArtists } = require('./09_concert_artists.seed');
const { seedZones } = require('./10_zones.seed');
const { seedSeats } = require('./11_seats.seed');
const { seedTicketTypes } = require('./12_ticket_types.seed');

async function main() {
  console.log('🌱 Bắt đầu nạp dữ liệu (Seeding)...');

  console.log('🧹 Xóa Redis cache...');
  try {
    await redis.flushall();
  } catch (err) {
    console.error('Không thể xóa Redis (có thể Redis chưa bật):', err.message);
  }

  // Xóa dữ liệu cũ (từ bảng con lên bảng cha)
  await prisma.transactions.deleteMany();
  await prisma.tickets.deleteMany();
  await prisma.order_items.deleteMany();
  await prisma.orders.deleteMany();
  await prisma.seats.deleteMany();
  await prisma.zones.deleteMany();
  await prisma.ticket_types.deleteMany();
  await prisma.concert_artists.deleteMany();
  await prisma.concert_genres.deleteMany();
  await prisma.concerts.deleteMany();
  await prisma.artists.deleteMany();
  await prisma.genres.deleteMany();
  await prisma.venues.deleteMany();
  await prisma.user_addresses.deleteMany();
  await prisma.user_profiles.deleteMany();
  await prisma.notifications.deleteMany();
  await prisma.guest_list.deleteMany();
  await prisma.checker_assignments.deleteMany();
  await prisma.users.deleteMany();

  // Nạp dữ liệu mới
  const users = await seedUsers(prisma);
  await seedUserProfiles(prisma, users);
  await seedUserAddresses(prisma, users);

  const venues = await seedVenues(prisma);
  const genres = await seedGenres(prisma);
  const artists = await seedArtists(prisma); // Đảm bảo 20 artists

  const concerts = await seedConcerts(prisma, users, venues); // Đảm bảo 20 concerts
  await seedConcertGenres(prisma, concerts, genres);
  await seedConcertArtists(prisma, concerts, artists);

  const zones = await seedZones(prisma, concerts);
  await seedSeats(prisma, zones);
  await seedTicketTypes(prisma, concerts, zones);

  console.log('✅ Hoàn tất nạp dữ liệu!');
}

main()
  .catch((e) => {
    console.error('❌ Lỗi chạy seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    if (redis && typeof redis.quit === 'function') {
      await redis.quit();
    }
    process.exit(0);
  });
