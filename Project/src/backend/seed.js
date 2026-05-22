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

async function runSeed() {
  try {
    await sequelize.authenticate();
    console.log('✅ Connected to Database');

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
        title: 'Anh Trai Say Hi - Concert 2024',
        artistName: 'Anh Trai Say Hi',
        venue: 'SVĐ Mỹ Đình',
        address: 'Số 1 Lê Đức Thọ, Nam Từ Liêm, Hà Nội',
        description: 'Đêm nhạc hoành tráng quy tụ 30 anh trai đình đám nhất Việt Nam.',
        coverImage: 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?q=80&w=2070',
        eventDate: new Date('2024-12-28T19:00:00+07:00'),
        saleStartDate: new Date('2024-11-01T09:00:00+07:00'),
        status: 'PUBLISHED',
        seatMapSvg: SEAT_MAP_SVG,
        ticketTypes: [
          { name: 'SVIP', price: 5000000, qty: 500, max: 2, zoneId: 'ZONE_SVIP' },
          { name: 'VIP', price: 3500000, qty: 1500, max: 4, zoneId: 'ZONE_VIP' },
          { name: 'GA', price: 1500000, qty: 5000, max: 6, zoneId: 'ZONE_GA' }
        ]
      },
      {
        title: 'Anh Trai Vượt Ngàn Chông Gai 2024',
        artistName: 'Các Tài Năng Huyền Thoại',
        venue: 'Nhà thi đấu Phú Thọ',
        address: '1 Lữ Gia, Quận 11, TP.HCM',
        description: 'Sân khấu bùng nổ của các anh tài vượt chông gai.',
        coverImage: 'https://images.unsplash.com/photo-1540039155732-d674d6e3e0a1?q=80&w=2069',
        eventDate: new Date('2024-12-20T20:00:00+07:00'),
        saleStartDate: new Date('2024-11-10T09:00:00+07:00'),
        status: 'PUBLISHED',
        seatMapSvg: SEAT_MAP_SVG,
        ticketTypes: [
          { name: 'SVIP', price: 4000000, qty: 300, max: 2, zoneId: 'ZONE_SVIP' },
          { name: 'VIP', price: 2500000, qty: 1000, max: 4, zoneId: 'ZONE_VIP' },
          { name: 'GA', price: 1000000, qty: 3000, max: 6, zoneId: 'ZONE_GA' }
        ]
      },
      {
        title: 'Em Xinh Say Hi - Nhạc Hội GenZ',
        artistName: 'Mono, Wren Evans, Tlinh',
        venue: 'Khu công nghệ cao Hòa Lạc',
        address: 'Thạch Thất, Hà Nội',
        description: 'Đêm nhạc hội tụ các nghệ sĩ GenZ hot nhất hiện nay.',
        coverImage: 'https://images.unsplash.com/photo-1470229722913-7c092b322233?q=80&w=2070',
        eventDate: new Date('2025-01-10T18:00:00+07:00'),
        saleStartDate: new Date('2024-12-05T09:00:00+07:00'),
        status: 'PUBLISHED',
        seatMapSvg: SEAT_MAP_SVG,
        ticketTypes: [
          { name: 'VIP', price: 2000000, qty: 500, max: 4, zoneId: 'ZONE_VIP' },
          { name: 'GA', price: 800000, qty: 4000, max: 10, zoneId: 'ZONE_GA' }
        ]
      },
      {
        title: 'Chị Đẹp Đạp Gió Rẽ Sóng 2024',
        artistName: '30 Chị Đẹp',
        venue: 'Cung Thể Thao Quần Ngựa',
        address: 'Văn Cao, Ba Đình, Hà Nội',
        description: 'Concert kết hợp âm nhạc và vũ đạo đỉnh cao từ dàn chị đẹp tài năng nhất showbiz Việt.',
        coverImage: 'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?q=80&w=2070',
        eventDate: new Date('2025-02-14T20:00:00+07:00'),
        saleStartDate: new Date('2025-01-01T09:00:00+07:00'),
        status: 'PUBLISHED',
        seatMapSvg: SEAT_MAP_SVG,
        ticketTypes: [
          { name: 'SVIP', price: 6000000, qty: 200, max: 2, zoneId: 'ZONE_SVIP' },
          { name: 'VIP', price: 4000000, qty: 800, max: 4, zoneId: 'ZONE_VIP' },
          { name: 'GA', price: 1800000, qty: 3000, max: 6, zoneId: 'ZONE_GA' }
        ]
      },
      {
        title: 'Hà Anh Tuấn Live Concert "Chân Trời Rực Rỡ"',
        artistName: 'Hà Anh Tuấn',
        venue: 'Sân vận động Hoa Lư',
        address: 'Số 2 Đinh Tiên Hoàng, Đa Kao, Quận 1, TP.HCM',
        description: 'Một đêm nhạc cảm xúc và thăng hoa cùng những bản tình ca vượt thời gian của Hà Anh Tuấn.',
        coverImage: 'https://images.unsplash.com/photo-1478147427282-58a87a120781?q=80&w=2070',
        eventDate: new Date('2024-11-15T20:00:00+07:00'),
        saleStartDate: new Date('2024-10-01T09:00:00+07:00'),
        status: 'PUBLISHED',
        seatMapSvg: SEAT_MAP_SVG,
        ticketTypes: [
          { name: 'SVIP', price: 4500000, qty: 300, max: 2, zoneId: 'ZONE_SVIP' },
          { name: 'VIP', price: 3000000, qty: 1000, max: 4, zoneId: 'ZONE_VIP' },
          { name: 'GA', price: 1200000, qty: 4000, max: 4, zoneId: 'ZONE_GA' }
        ]
      },
      {
        title: 'THE ERAS TOUR - Taylor Swift (Vietnam Edition)',
        artistName: 'Taylor Swift',
        venue: 'SVĐ Mỹ Đình',
        address: 'Số 1 Lê Đức Thọ, Nam Từ Liêm, Hà Nội',
        description: 'Hành trình âm nhạc qua các thời kỳ của Taylor Swift lần đầu tiên đến Việt Nam.',
        coverImage: 'https://images.unsplash.com/photo-1540520857313-2d2c1840cb0d?q=80&w=2070',
        eventDate: new Date('2025-05-20T19:00:00+07:00'),
        saleStartDate: new Date('2025-03-01T09:00:00+07:00'),
        status: 'PUBLISHED',
        seatMapSvg: SEAT_MAP_SVG,
        ticketTypes: [
          { name: 'SVIP', price: 10000000, qty: 500, max: 2, zoneId: 'ZONE_SVIP' },
          { name: 'VIP', price: 7000000, qty: 2000, max: 2, zoneId: 'ZONE_VIP' },
          { name: 'CAT1', price: 5000000, qty: 5000, max: 4, zoneId: 'ZONE_VIP_LEFT' },
          { name: 'CAT2', price: 3000000, qty: 8000, max: 4, zoneId: 'ZONE_GA' }
        ]
      },
      {
        title: 'BLACKPINK WORLD TOUR [BORN PINK] IN HANOI (Encore)',
        artistName: 'BLACKPINK',
        venue: 'SVĐ Mỹ Đình',
        address: 'Số 1 Lê Đức Thọ, Nam Từ Liêm, Hà Nội',
        description: 'Sự trở lại bùng nổ của 4 cô gái nhà YG Entertainment.',
        coverImage: 'https://images.unsplash.com/photo-1506157786151-b8491531f063?q=80&w=2070',
        eventDate: new Date('2025-06-15T19:30:00+07:00'),
        saleStartDate: new Date('2025-04-10T12:00:00+07:00'),
        status: 'DRAFT',
        seatMapSvg: SEAT_MAP_SVG,
        ticketTypes: [
          { name: 'VIP', price: 9800000, qty: 1000, max: 2, zoneId: 'ZONE_SVIP' },
          { name: 'PLATINUM', price: 7800000, qty: 2000, max: 2, zoneId: 'ZONE_VIP' },
          { name: 'CAT 1', price: 5800000, qty: 4000, max: 4, zoneId: 'ZONE_VIP_RIGHT' },
          { name: 'CAT 2', price: 3800000, qty: 6000, max: 4, zoneId: 'ZONE_GA' }
        ]
      },
      {
        title: 'Vũ. - Concert Tour "Một Vạn Năm"',
        artistName: 'Thái Vũ',
        venue: 'Trung tâm Hội chợ và Triển lãm Sài Gòn (SECC)',
        address: '799 Nguyễn Văn Linh, Quận 7, TP.HCM',
        description: 'Chìm đắm trong không gian âm nhạc indie mộc mạc và sâu lắng.',
        coverImage: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=2070',
        eventDate: new Date('2024-12-05T20:00:00+07:00'),
        saleStartDate: new Date('2024-10-15T10:00:00+07:00'),
        status: 'PUBLISHED',
        seatMapSvg: SEAT_MAP_SVG,
        ticketTypes: [
          { name: 'VIP', price: 2000000, qty: 800, max: 4, zoneId: 'ZONE_VIP' },
          { name: 'GA', price: 800000, qty: 5000, max: 6, zoneId: 'ZONE_GA' }
        ]
      },
      {
        title: 'Đen Vâu - Show của Đen',
        artistName: 'Đen Vâu',
        venue: 'Cung Thể thao Điền kinh Trong nhà',
        address: 'Phố Trần Hữu Dực, Nam Từ Liêm, Hà Nội',
        description: 'Liveshow kỉ niệm 10 năm ca hát của rapper Đen Vâu, hứa hẹn nhiều bất ngờ.',
        coverImage: 'https://images.unsplash.com/photo-1521337581100-8ca9a73a5f79?q=80&w=2069',
        eventDate: new Date('2025-03-08T19:30:00+07:00'),
        saleStartDate: new Date('2025-01-15T12:00:00+07:00'),
        status: 'PUBLISHED',
        seatMapSvg: SEAT_MAP_SVG,
        ticketTypes: [
          { name: 'Đồng Âm VIP', price: 2500000, qty: 1000, max: 4, zoneId: 'ZONE_VIP' },
          { name: 'Đồng Âm GA', price: 1000000, qty: 7000, max: 6, zoneId: 'ZONE_GA' }
        ]
      },
      {
        title: 'Lễ hội Âm nhạc Quốc tế HOZO 2024',
        artistName: 'Nhiều Nghệ Sĩ Quốc Tế & Việt Nam',
        venue: 'Phố đi bộ Nguyễn Huệ',
        address: 'Nguyễn Huệ, Quận 1, TP.HCM',
        description: 'Lễ hội âm nhạc quốc tế thường niên lớn nhất TP.HCM với sự tham gia của hàng chục nghệ sĩ tên tuổi.',
        coverImage: 'https://images.unsplash.com/photo-1429962714451-bb934ecdc4ec?q=80&w=2070',
        eventDate: new Date('2024-12-31T16:00:00+07:00'),
        saleStartDate: new Date('2024-11-20T09:00:00+07:00'),
        status: 'PUBLISHED',
        seatMapSvg: SEAT_MAP_SVG,
        ticketTypes: [
          { name: 'FANZONE', price: 1500000, qty: 2000, max: 4, zoneId: 'ZONE_VIP' },
          { name: 'GENERAL', price: 500000, qty: 10000, max: 10, zoneId: 'ZONE_GA' }
        ]
      }
    ];

    for (const data of concertsData) {
      const [concert, created] = await Concert.findOrCreate({
        where: { title: data.title },
        defaults: {
          artistName: data.artistName,
          venue: data.venue,
          address: data.address,
          description: data.description,
          coverImage: data.coverImage,
          eventDate: data.eventDate,
          saleStartDate: data.saleStartDate,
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
            remainingQuantity: type.qty,
            maxPerUser: type.max,
            zoneId: type.zoneId
          });
          
          await redis.set(`concert:${concert.id}:ticket:${ticketType.id}:stock`, type.qty);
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
