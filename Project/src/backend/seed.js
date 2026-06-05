const { User, Concert, TicketType, Order, OrderItem, Ticket, GuestList, CheckInSync, Notification, sequelize } = require('./src/models');
const { redis } = require('./src/config/redis');
const bcrypt = require('bcrypt');
require('dotenv').config();

const SEAT_MAP_SVG = `<svg viewBox="0 0 800 600" xmlns="http://www.w3.org/2000/svg">
  <rect width="800" height="600" fill="#f0f0f0"/>
  <!-- Stage -->
  <path d="M 200 50 Q 400 100 600 50 L 600 10 L 200 10 Z" fill="#333" />
  <text x="400" y="40" font-family="Arial" font-size="20" font-weight="bold" fill="#fff" text-anchor="middle">SÂN KHẤU</text>
  
  <!-- SVIP Zone -->
  <rect id="ZONE_SVIP" x="300" y="150" width="200" height="100" rx="10" fill="#FFD700" stroke="#B8860B" stroke-width="2" cursor="pointer"/>
  <text x="400" y="210" font-family="Arial" font-size="24" font-weight="bold" fill="#000" text-anchor="middle" pointer-events="none">SVIP</text>
  
  <!-- VIP Zones -->
  <rect id="ZONE_VIP_LEFT" x="100" y="150" width="180" height="150" rx="10" fill="#FF7F50" stroke="#FF4500" stroke-width="2" cursor="pointer"/>
  <text x="190" y="230" font-family="Arial" font-size="20" font-weight="bold" fill="#fff" text-anchor="middle" pointer-events="none">VIP TRÁI</text>
  
  <rect id="ZONE_VIP_RIGHT" x="520" y="150" width="180" height="150" rx="10" fill="#FF7F50" stroke="#FF4500" stroke-width="2" cursor="pointer"/>
  <text x="610" y="230" font-family="Arial" font-size="20" font-weight="bold" fill="#fff" text-anchor="middle" pointer-events="none">VIP PHẢI</text>
  
  <!-- GA Zone -->
  <rect id="ZONE_GA" x="100" y="320" width="600" height="200" rx="10" fill="#87CEFA" stroke="#4682B4" stroke-width="2" cursor="pointer"/>
  <text x="400" y="420" font-family="Arial" font-size="30" font-weight="bold" fill="#000" text-anchor="middle" pointer-events="none">Khu Vực GA</text>
</svg>`;

const { ensureRuntimeSchema } = require('./src/config/schemaMigrations');

async function runSeed() {
  try {
    await sequelize.authenticate();
    console.log('✅ Connected to Database');

    await sequelize.sync({ alter: false });
    await ensureRuntimeSchema(sequelize);
    console.log('✅ Runtime schema migrations applied.');

    // 1. Create Admin
    const adminPassword = await bcrypt.hash('admin123', 10);
    const [admin] = await User.findOrCreate({
      where: { email: 'admin@ticketbox.vn' },
      defaults: {
        passwordHash: adminPassword,
        fullName: 'System Admin',
        phone: '0901234567',
        role: 'ADMIN'
      }
    });
    console.log('✅ Admin user created (admin@ticketbox.vn / admin123)');

    // 1.5 Create Audience and Checker
    const defaultPassword = await bcrypt.hash('password123', 10);

    const audiences = [];
    for (let i = 1; i <= 3; i++) {
      const [audience] = await User.findOrCreate({
        where: { email: `audience${i}@ticketbox.vn` },
        defaults: {
          passwordHash: defaultPassword,
          fullName: `Test Audience ${i}`,
          phone: `090999999${i}`,
          role: 'AUDIENCE'
        }
      });
      audiences.push(audience);
    }

    const checkers = [];
    for (let i = 1; i <= 2; i++) {
      const [checker] = await User.findOrCreate({
        where: { email: `checker${i}@ticketbox.vn` },
        defaults: {
          passwordHash: defaultPassword,
          fullName: `Gate Checker ${i}`,
          phone: `090888888${i}`,
          role: 'CHECKER'
        }
      });
      checkers.push(checker);
    }
    console.log('✅ Audience & Checker users created');

    // 2. Concerts Data
    const concertsData = [
      {
        title: 'The Eras Tour - Vietnam Edition',
        artistName: 'Taylor Swift',
        venue: 'Sân vận động Mỹ Đình, Hà Nội',
        address: 'Số 1 Lê Đức Thọ, Nam Từ Liêm, Hà Nội',
        description: 'Hành trình âm nhạc qua các thời kỳ của Taylor Swift lần đầu tiên đến Việt Nam. Case: Concert Tương lai (FUTURE) - Vé chưa mở bán (NOT_OPEN)',
        coverImage: 'https://images.unsplash.com/photo-1540520857313-2d2c1840cb0d?q=80&w=2070',
        genres: ['Pop', 'Country'],
        eventDate: new Date('2026-10-15T19:00:00Z'),
        endTime: new Date('2026-10-15T23:00:00Z'),
        saleStartDate: new Date('2026-08-01T09:00:00Z'),
        saleEndDate: new Date('2026-10-14T23:59:59Z'),
        status: 'PUBLISHED',
        seatMapSvg: SEAT_MAP_SVG,
        ticketTypes: [
          { name: 'SVIP', price: 9500000, qty: 10000, max: 2, zoneId: 'ZONE_SVIP' },
          { name: 'VIP', price: 5000000, qty: 10000, max: 4, zoneId: 'ZONE_VIP' },
          { name: 'GA', price: 1500000, qty: 20000, max: 6, zoneId: 'ZONE_GA' }
        ]
      },
      {
        title: 'Rap Việt All-Star 2026',
        artistName: 'Nhiều Nghệ Sĩ',
        venue: 'SECC, TP. Hồ Chí Minh',
        address: '799 Nguyễn Văn Linh, Quận 7, TP.HCM',
        description: 'Sân khấu bùng nổ của Rap Việt. Case: Concert Sắp diễn ra (SOON) - Nhưng vé đã hết (SOLD_OUT) do available = 0',
        coverImage: 'https://images.unsplash.com/photo-1521337581100-8ca9a73a5f79?q=80&w=2069',
        genres: ['Rap', 'Hip-hop'],
        eventDate: new Date('2026-06-06T20:00:00Z'),
        endTime: new Date('2026-06-06T23:30:00Z'),
        saleStartDate: new Date('2026-05-01T10:00:00Z'),
        saleEndDate: new Date('2026-06-05T23:59:59Z'),
        status: 'PUBLISHED',
        seatMapSvg: SEAT_MAP_SVG,
        ticketTypes: [
          { name: 'SVIP', price: 3500000, qty: 5000, max: 2, zoneId: 'ZONE_SVIP', available: 0 },
          { name: 'VIP', price: 2000000, qty: 5000, max: 4, zoneId: 'ZONE_VIP', available: 0 },
          { name: 'GA', price: 800000, qty: 5000, max: 6, zoneId: 'ZONE_GA', available: 0 }
        ]
      },
      {
        title: 'Symphony under the Stars',
        artistName: 'Dàn nhạc giao hưởng VNSO',
        venue: 'Nhà hát Lớn Hà Nội',
        address: '1 Tràng Tiền, Hoàn Kiếm, Hà Nội',
        description: 'Đêm nhạc giao hưởng ngoài trời. Case: Concert Tương lai (FUTURE) - Vé đang mở bán (ON_SALE)',
        coverImage: 'https://images.unsplash.com/photo-1470229722913-7c092b322233?q=80&w=2070',
        genres: ['Classical', 'Instrumental'],
        eventDate: new Date('2026-08-20T19:30:00Z'),
        endTime: new Date('2026-08-20T22:00:00Z'),
        saleStartDate: new Date('2026-05-15T08:00:00Z'),
        saleEndDate: new Date('2026-08-19T23:59:59Z'),
        status: 'PUBLISHED',
        seatMapSvg: SEAT_MAP_SVG,
        ticketTypes: [
          { name: 'VIP', price: 5000000, qty: 200, max: 4, zoneId: 'ZONE_VIP', available: 44 },
          { name: 'GA', price: 2000000, qty: 400, max: 10, zoneId: 'ZONE_GA', available: 80 }
        ]
      },
      {
        title: 'K-Pop SuperFest HCMC',
        artistName: 'Nhiều Nghệ Sĩ K-Pop',
        venue: 'Sân vận động Thống Nhất, TP.HCM',
        address: '138 Đào Duy Từ, Phường 6, Quận 10, TP.HCM',
        description: 'Đại nhạc hội K-Pop lớn nhất năm. Case: Concert Đã kết thúc (ENDED) - Vé không còn bán (CLOSED)',
        coverImage: 'https://images.unsplash.com/photo-1506157786151-b8491531f063?q=80&w=2070',
        genres: ['K-Pop', 'EDM'],
        eventDate: new Date('2025-12-31T20:00:00Z'),
        endTime: new Date('2026-01-01T01:00:00Z'),
        saleStartDate: new Date('2025-11-01T10:00:00Z'),
        saleEndDate: new Date('2025-12-30T23:59:59Z'),
        status: 'PUBLISHED',
        seatMapSvg: SEAT_MAP_SVG,
        ticketTypes: [
          { name: 'VIP', price: 4500000, qty: 5000, max: 2, zoneId: 'ZONE_SVIP', available: 0 },
          { name: 'GA', price: 1200000, qty: 20000, max: 4, zoneId: 'ZONE_GA', available: 0 }
        ]
      }
    ];

    for (const data of concertsData) {
      // Compute denormalized values
      const minPrice = Math.min(...data.ticketTypes.map(t => t.price));
      const maxPrice = Math.max(...data.ticketTypes.map(t => t.price));
      const totalTickets = data.ticketTypes.reduce((sum, t) => sum + t.qty, 0);
      const availableTickets = data.ticketTypes.reduce((sum, t) => sum + (t.available !== undefined ? t.available : t.qty), 0);

      const [concert, created] = await Concert.findOrCreate({
        where: { title: data.title },
        defaults: {
          artistName: data.artistName,
          venue: data.venue,
          address: data.address,
          description: data.description,
          coverImage: data.coverImage,
          genres: data.genres,
          eventDate: data.eventDate,
          endTime: data.endTime,
          saleStartDate: data.saleStartDate,
          saleEndDate: data.saleEndDate,
          minPrice,
          maxPrice,
          totalTickets,
          availableTickets,
          status: data.status,
          seatMapSvg: data.seatMapSvg,
          createdBy: admin.id
        }
      });

      if (created) {
        console.log(`✅ Created Concert: ${concert.title}`);
        for (const type of data.ticketTypes) {
          const ticketType = await TicketType.create({
            concertId: concert.id,
            name: type.name,
            price: type.price,
            totalQuantity: type.qty,
            remainingQuantity: type.available !== undefined ? type.available : type.qty,
            maxPerUser: type.max,
            zoneId: type.zoneId
          });

          const redisStock = type.available !== undefined ? type.available : type.qty;
          await redis.set(`concert:${concert.id}:ticket:${ticketType.id}:stock`, redisStock);
          console.log(`   - Created Ticket Type: ${ticketType.name} (Qty: ${type.qty}) -> Synced to Redis`);
        }
      } else {
        console.log(`⏩ Skipped Concert (already exists): ${concert.title}`);
      }
    }
    // 3. Seed Order, Ticket, GuestList, CheckInSync, and Notification for the first concert
    const firstConcert = await Concert.findOne({ include: [{ model: TicketType, as: 'ticketTypes' }] });
    if (firstConcert && firstConcert.ticketTypes.length > 0) {
      const ticketType = firstConcert.ticketTypes[0];

      for (let i = 1; i <= 5; i++) {
        const orderAmount = ticketType.price * 2;
        const audience = audiences[i % audiences.length];

        const [order] = await Order.findOrCreate({
          where: { idempotencyKey: `seed-order-uuid-100${i}` },
          defaults: {
            userId: audience.id,
            concertId: firstConcert.id,
            totalAmount: orderAmount,
            status: 'PAID',
            paymentMethod: 'VNPAY',
            paymentRef: `VNPAY-SEED-100${i}`,
            paidAt: new Date()
          }
        });

        await OrderItem.findOrCreate({
          where: { orderId: order.id },
          defaults: {
            ticketTypeId: ticketType.id,
            quantity: 2,
            unitPrice: ticketType.price
          }
        });

        const [ticket] = await Ticket.findOrCreate({
          where: { qrCode: `TBKV-${ticketType.zoneId}-SEED-QR-100${i}` },
          defaults: {
            orderId: order.id,
            ticketTypeId: ticketType.id,
            userId: audience.id,
            status: 'USED' // We make it USED to simulate checked-in tickets
          }
        });

        await CheckInSync.findOrCreate({
          where: { ticketId: ticket.id },
          defaults: {
            checkerId: checkers[0].id,
            checkedAt: new Date(),
            deviceId: 'DEVICE-SEED-01',
            isSynced: true
          }
        });

        await Notification.findOrCreate({
          where: { userId: audience.id, content: `Đơn hàng ${order.id} của bạn đã được thanh toán thành công.` },
          defaults: {
            type: 'TICKET_CONFIRMED',
            channel: 'IN_APP',
            status: 'SENT',
            sentAt: new Date()
          }
        });

        await GuestList.findOrCreate({
          where: { guestEmail: `vipguest${i}@sponsor.com` },
          defaults: {
            concertId: firstConcert.id,
            guestName: `VIP Sponsor Guest ${i}`,
            guestPhone: `091111110${i}`,
            sponsorName: 'Tech Sponsor Inc',
            zone: 'VIP',
            status: 'PENDING'
          }
        });
      }

      console.log(`✅ Seeded Orders, Tickets, GuestList, CheckIns, and Notifications for ${firstConcert.title}`);
    }

    console.log('\\n🎉 All Seed Data Loaded Successfully!');
    process.exit(0);
  } catch (err) {
    console.error('❌ Error seeding data:', err);
    process.exit(1);
  }
}

runSeed();
