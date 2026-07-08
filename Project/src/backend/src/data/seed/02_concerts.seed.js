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

const ARTISTS = [
  'Sơn Tùng M-TP', 'Đen Vâu', 'Hồ Ngọc Hà', 'Mỹ Tâm', 'Noo Phước Thịnh',
  'Đông Nhi', 'Bích Phương', 'Vũ Cát Tường', 'Tóc Tiên', 'Hoàng Thuỳ Linh',
  'Binz', 'Karik', 'Suboi', 'JustaTee', 'Rhymastic',
  'Soobin', 'Trúc Nhân', 'Mono', 'HIEUTHUHAI', 'Amee'
];

const VENUES = [
  { name: 'Sân vận động Mỹ Đình', address: 'Số 1 Lê Đức Thọ, Nam Từ Liêm, Hà Nội' },
  { name: 'Nhà hát Hòa Bình', address: '240 Đường 3 Tháng 2, Phường 12, Quận 10, TP.HCM' },
  { name: 'SECC Quận 7', address: '799 Nguyễn Văn Linh, Tân Phú, Quận 7, TP.HCM' },
  { name: 'Sân vận động Quân khu 7', address: '2 Phổ Quang, Phường 2, Tân Bình, TP.HCM' },
  { name: 'Cung Văn hóa Hữu nghị Việt Xô', address: '91 Trần Hưng Đạo, Hoàn Kiếm, Hà Nội' }
];

const GENRES = ['Pop', 'Rap', 'Hip Hop', 'Ballad', 'Indie', 'R&B', 'EDM', 'Rock'];

const fs = require('fs');
const path = require('path');

let IMAGES = [];
try {
  const imagesPath = path.join(__dirname, 'concert_images.json');
  IMAGES = JSON.parse(fs.readFileSync(imagesPath, 'utf8'));
} catch (err) {
  console.error('Lỗi khi đọc file concert_images.json:', err.message);
  IMAGES = ['https://placehold.co/600x400/121214/FFFFFF/png?text=TicketBox+Concert'];
}


const STATUSES = ['PUBLISHED', 'PUBLISHED', 'COMPLETED', 'DRAFT', 'CANCELLED', 'PUBLISHED', 'PUBLISHED'];

// Helper function to get random items from array
function getRandomItems(arr, count) {
  const shuffled = [...arr].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

// Helper function to get random date between start and end
function getRandomDate(start, end) {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

async function seedConcerts(prisma, adminUser, organizer) {
  console.log('⏳ Đang nạp 20 Artists...');
  const createdArtists = [];
  
  for (const artistName of ARTISTS) {
    const artist = await prisma.artists.create({
      data: {
        name: artistName,
        bio: `Nghệ sĩ ${artistName} là một trong những tên tuổi nổi bật nhất hiện nay.`,
        avatar: IMAGES[Math.floor(Math.random() * IMAGES.length)]
      }
    });
    createdArtists.push(artist);
  }
  console.log(`✅ Nạp thành công ${createdArtists.length} Artists.`);

  console.log('⏳ Đang nạp 20 Concerts...');
  const createdConcerts = [];

  for (let i = 1; i <= 20; i++) {
    const numArtists = Math.floor(Math.random() * 3) + 5; // 5 to 7 artists
    const selectedArtists = getRandomItems(createdArtists, numArtists);
    
    const venue = VENUES[Math.floor(Math.random() * VENUES.length)];
    const image = IMAGES[Math.floor(Math.random() * IMAGES.length)];
    const status = STATUSES[Math.floor(Math.random() * STATUSES.length)];
    const creator = Math.random() > 0.5 ? adminUser.id : organizer.id;
    const selectedGenres = getRandomItems(GENRES, Math.floor(Math.random() * 2) + 1);

    const now = new Date();
    let eventDate;
    if (status === 'COMPLETED') {
      eventDate = getRandomDate(new Date(now.getFullYear() - 1, 0, 1), new Date(now.getTime() - 86400000));
    } else {
      eventDate = getRandomDate(new Date(now.getTime() + 86400000 * 30), new Date(now.getFullYear() + 2, 11, 31));
    }
    
    const saleStartDate = new Date(eventDate.getTime() - 86400000 * 60);
    const saleEndDate = new Date(eventDate.getTime() - 86400000);
    const endTime = new Date(eventDate.getTime() + 86400000 * 0.2);

    const minPrice = 500000 + Math.floor(Math.random() * 5) * 100000;
    const maxPrice = minPrice + 2000000 + Math.floor(Math.random() * 10) * 500000;
    
    const totalTickets = 1000 + Math.floor(Math.random() * 9000);
    const availableTickets = status === 'COMPLETED' ? 0 : totalTickets;

    const concertTitle = `Đại Nhạc Hội ${selectedArtists[0].name} và Những Người Bạn - Vol ${i}`;

    const concert = await prisma.concerts.create({
      data: {
        title: concertTitle,
        venue: venue.name,
        address: venue.address,
        description: `Sự kiện âm nhạc lớn nhất trong năm. Trạng thái: ${status}`,
        cover_image: image,
        genres: selectedGenres,
        event_date: eventDate,
        end_time: endTime,
        sale_start_date: saleStartDate,
        sale_end_date: saleEndDate,
        status: status,
        seat_map_svg: SEAT_MAP_SVG,
        created_by: creator,
        min_price: minPrice,
        max_price: maxPrice,
        total_tickets: totalTickets,
        available_tickets: availableTickets,
        ticket_types: {
          create: [
            { name: 'GA', price: minPrice, total_quantity: Math.floor(totalTickets * 0.6), remaining_quantity: status === 'COMPLETED' ? 0 : Math.floor(totalTickets * 0.6), max_per_user: 4, zone_id: 'ZONE_GA', benefits: 'Khu vực đứng chung' },
            { name: 'VIP Left', price: minPrice + (maxPrice - minPrice) / 2, total_quantity: Math.floor(totalTickets * 0.15), remaining_quantity: status === 'COMPLETED' ? 0 : Math.floor(totalTickets * 0.15), max_per_user: 2, zone_id: 'ZONE_VIP_LEFT', benefits: 'Khu vực VIP bên trái' },
            { name: 'VIP Right', price: minPrice + (maxPrice - minPrice) / 2, total_quantity: Math.floor(totalTickets * 0.15), remaining_quantity: status === 'COMPLETED' ? 0 : Math.floor(totalTickets * 0.15), max_per_user: 2, zone_id: 'ZONE_VIP_RIGHT', benefits: 'Khu vực VIP bên phải' },
            { name: 'SVIP', price: maxPrice, total_quantity: Math.floor(totalTickets * 0.1), remaining_quantity: status === 'COMPLETED' ? 0 : Math.floor(totalTickets * 0.1), max_per_user: 2, zone_id: 'ZONE_SVIP', benefits: 'Khu vực ngay giữa sân khấu, vé VIP LOUNGE, quà tặng độc quyền' }
          ]
        },
        concert_artists: {
          create: selectedArtists.map(artist => ({
            artist_id: artist.id
          }))
        }
      }
    });

    createdConcerts.push(concert);
  }

  console.log('✅ Nạp thành công 20 Concerts với các Artists liên kết.');
  return createdConcerts;
}

module.exports = { seedConcerts };
