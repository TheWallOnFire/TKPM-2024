const LAYOUT = {
  name: 'Standard',
  svg: `<svg viewBox="0 0 800 600" xmlns="http://www.w3.org/2000/svg">
  <rect width="800" height="600" fill="#f0f0f0"/>
  <path d="M 200 50 Q 400 100 600 50 L 600 10 L 200 10 Z" fill="#333" />
  <text x="400" y="40" font-family="Arial" font-size="20" font-weight="bold" fill="#fff" text-anchor="middle">SÂN KHẤU</text>
  <rect id="ZONE_SVIP" x="300" y="140" width="200" height="60" rx="10" fill="#ec4899" stroke="#be185d" stroke-width="2" cursor="pointer"/>
  <text x="400" y="175" font-family="Arial" font-size="20" font-weight="bold" fill="#fff" text-anchor="middle" pointer-events="none">SVIP</text>
  <rect id="ZONE_VIP" x="300" y="220" width="200" height="80" rx="10" fill="#f59e0b" stroke="#b45309" stroke-width="2" cursor="pointer"/>
  <text x="400" y="265" font-family="Arial" font-size="20" font-weight="bold" fill="#fff" text-anchor="middle" pointer-events="none">VIP</text>
  <rect id="ZONE_CAT1" x="100" y="140" width="180" height="160" rx="10" fill="#06b6d4" stroke="#0e7490" stroke-width="2" cursor="pointer"/>
  <text x="190" y="225" font-family="Arial" font-size="20" font-weight="bold" fill="#fff" text-anchor="middle" pointer-events="none">CAT 1</text>
  <rect id="ZONE_CAT2" x="520" y="140" width="180" height="160" rx="10" fill="#10b981" stroke="#047857" stroke-width="2" cursor="pointer"/>
  <text x="610" y="225" font-family="Arial" font-size="20" font-weight="bold" fill="#fff" text-anchor="middle" pointer-events="none">CAT 2</text>
  <rect id="ZONE_GA" x="100" y="320" width="600" height="130" rx="10" fill="#8b5cf6" stroke="#5b21b6" stroke-width="2" cursor="pointer"/>
  <text x="400" y="390" font-family="Arial" font-size="24" font-weight="bold" fill="#fff" text-anchor="middle" pointer-events="none">Khu Vực GA</text>
</svg>`,
  zones: [
    { id: 'SVIP', label: 'SVIP', d: 'M 300 140 L 500 140 L 500 200 L 300 200 Z', color: '#ec4899', textY: 170 },
    { id: 'VIP', label: 'VIP', d: 'M 300 220 L 500 220 L 500 300 L 300 300 Z', color: '#f59e0b', textY: 260 },
    { id: 'CAT1', label: 'CAT 1', d: 'M 100 140 L 280 140 L 280 300 L 100 300 Z', color: '#06b6d4', textY: 220 },
    { id: 'CAT2', label: 'CAT 2', d: 'M 520 140 L 700 140 L 700 300 L 520 300 Z', color: '#10b981', textY: 220 },
    { id: 'GA', label: 'GA', d: 'M 100 320 L 700 320 L 700 450 L 100 450 Z', color: '#8b5cf6', textY: 385 }
  ]
};

async function seedConcerts(prisma, users, venues) {
  const fs = require('fs');
  const path = require('path');
  
  console.log('⏳ Đang nạp 40 Concerts đa dạng trạng thái...');
  
  // Load images from JSON file
  let IMAGES = [];
  try {
    const imagesPath = path.join(__dirname, 'concert_images.json');
    IMAGES = JSON.parse(fs.readFileSync(imagesPath, 'utf8'));
  } catch (err) {
    console.error('Lỗi khi đọc file concert_images.json:', err.message);
    IMAGES = ['https://placehold.co/600x400/121214/FFFFFF/png?text=TicketBox+Concert'];
  }

  const created = [];
  for (let i = 1; i <= 40; i++) {
    const venue = venues[Math.floor(Math.random() * venues.length)];
    const image = IMAGES[Math.floor(Math.random() * IMAGES.length)];
    const creator = users.admin.id;

    const now = new Date();
    let status = 'PUBLISHED';
    let eventDate = new Date(now.getTime() + 86400000 * 30);
    let endTime = new Date(eventDate.getTime() + 3600000 * 3);
    let saleStartDate = new Date(now.getTime() - 86400000 * 10);
    let saleEndDate = new Date(eventDate.getTime() - 3600000);
    
    const scenario = i % 10;
    let descriptionExt = '';
    
    switch(scenario) {
    case 0:
      status = 'PUBLISHED';
      eventDate = new Date(now.getTime() + 86400000 * (10 + Math.random() * 20));
      descriptionExt = ' (Đang bán vé - FUTURE)';
      break;
    case 1:
      status = 'PUBLISHED';
      eventDate = new Date(now.getTime() + 3600000 * (2 + Math.random() * 10));
      saleEndDate = new Date(eventDate.getTime() - 1800000);
      descriptionExt = ' (Sắp diễn ra - SOON)';
      break;
    case 2:
      status = 'PUBLISHED';
      eventDate = new Date(now.getTime() - 3600000); // 1 hr ago
      endTime = new Date(now.getTime() + 3600000 * 2); // 2 hrs from now
      saleEndDate = new Date(now.getTime() - 7200000); // ended 2 hrs ago
      descriptionExt = ' (Đang diễn ra - ONGOING)';
      break;
    case 3:
      status = 'PUBLISHED';
      eventDate = new Date(now.getTime() - 86400000 * 5); // 5 days ago
      endTime = new Date(eventDate.getTime() + 3600000 * 3);
      saleStartDate = new Date(eventDate.getTime() - 86400000 * 30);
      saleEndDate = new Date(eventDate.getTime() - 86400000 * 1);
      descriptionExt = ' (Đã kết thúc, chờ hoàn tất - ENDED)';
      break;
    case 4:
      status = 'COMPLETED';
      eventDate = new Date(now.getTime() - 86400000 * 30); // 30 days ago
      endTime = new Date(eventDate.getTime() + 3600000 * 3);
      saleStartDate = new Date(eventDate.getTime() - 86400000 * 30);
      saleEndDate = new Date(eventDate.getTime() - 86400000 * 1);
      descriptionExt = ' (Đã hoàn tất - COMPLETED)';
      break;
    case 5:
      status = 'PENDING_REVIEW';
      eventDate = new Date(now.getTime() + 86400000 * 45); 
      descriptionExt = ' (Chờ duyệt - PENDING_REVIEW)';
      break;
    case 6:
      status = 'DRAFT';
      eventDate = new Date(now.getTime() + 86400000 * 60); 
      descriptionExt = ' (Bản nháp - DRAFT)';
      break;
    case 7:
      status = 'REJECTED';
      eventDate = new Date(now.getTime() + 86400000 * 15); 
      descriptionExt = ' (Bị từ chối - REJECTED)';
      break;
    case 8:
      status = 'CANCELLED';
      eventDate = new Date(now.getTime() + 86400000 * 25); 
      descriptionExt = ' (Đã hủy - CANCELLED)';
      break;
    case 9:
      status = 'PUBLISHED';
      eventDate = new Date(now.getTime() + 86400000 * 90); 
      saleStartDate = new Date(now.getTime() + 86400000 * 10); // sales start in 10 days
      saleEndDate = new Date(eventDate.getTime() - 86400000);
      descriptionExt = ' (Chưa mở bán vé - NOT_OPEN)';
      break;
    }

    if (scenario !== 2 && scenario !== 3 && scenario !== 4) {
      endTime = new Date(eventDate.getTime() + 3600000 * 3);
    }


    created.push(await prisma.concerts.create({
      data: {
        title: `Live Concert Đỉnh Cao Số ${i}`,
        description: `Đây là một sự kiện âm nhạc không thể bỏ lỡ số ${i}.${descriptionExt} (Setup: ${LAYOUT.name})`,
        venues: { connect: { id: venue.id } },
        event_date: eventDate,
        doors_open: new Date(eventDate.getTime() - 7200000),
        cover_image: image,
        seat_map_svg: LAYOUT.svg,
        seat_map_config: { zones: LAYOUT.zones },
        status: status,
        sale_start_date: saleStartDate,
        sale_end_date: saleEndDate,
        end_time: endTime,
        users: { connect: { id: creator } }
      }
    }));
  }
  console.log('✅ Nạp thành công 40 Concerts');
  return created;
}

module.exports = { seedConcerts };
