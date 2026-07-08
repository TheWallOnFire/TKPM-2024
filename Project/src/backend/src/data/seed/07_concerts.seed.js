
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
        description: `Đây là một sự kiện âm nhạc không thể bỏ lỡ số ${i}.${descriptionExt}`,
        venue_id: venue.id,
        event_date: eventDate,
        doors_open: new Date(eventDate.getTime() - 7200000),
        cover_image: image,
        seat_map_svg: '<svg viewBox="0 0 800 600"><rect width="800" height="600" fill="#f0f0f0"/></svg>',
        status: status,
        sale_start_date: saleStartDate,
        sale_end_date: saleEndDate,
        end_time: endTime,
        created_by: creator
      }
    }));
  }
  console.log('✅ Nạp thành công 40 Concerts');
  return created;
}

module.exports = { seedConcerts };
