function getRandomDate(start, end) {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

async function seedConcerts(prisma, users, venues) {
  console.log('⏳ Đang nạp 20 Concerts...');
  const STATUSES = ["PUBLISHED", "PUBLISHED", "COMPLETED", "DRAFT", "CANCELLED", "PUBLISHED", "PUBLISHED"];
  const IMAGES = [
    "https://images.unsplash.com/photo-1459749411175-04bf5292ceea?q=80&w=2070",
    "https://images.unsplash.com/photo-1470229722913-7c092bb5ace1?q=80&w=2070"
  ];

  const created = [];
  for (let i = 1; i <= 20; i++) {
    const venue = venues[Math.floor(Math.random() * venues.length)];
    const image = IMAGES[Math.floor(Math.random() * IMAGES.length)];
    const status = STATUSES[Math.floor(Math.random() * STATUSES.length)];
    const creator = Math.random() > 0.5 ? users.admin.id : users.organizer.id;

    const now = new Date();
    let eventDate;
    if (status === "COMPLETED") {
      eventDate = getRandomDate(new Date(now.getFullYear() - 1, 0, 1), new Date(now.getTime() - 86400000));
    } else {
      eventDate = getRandomDate(new Date(now.getTime() + 86400000 * 30), new Date(now.getFullYear() + 2, 11, 31));
    }
    
    const saleStartDate = new Date(eventDate.getTime() - 86400000 * 60);
    const saleEndDate = new Date(eventDate.getTime() - 86400000);
    const endTime = new Date(eventDate.getTime() + 86400000 * 0.2);

    created.push(await prisma.concerts.create({
      data: {
        title: `Live Concert Siêu Cấp Số ${i}`,
        description: `Đây là một sự kiện âm nhạc đỉnh cao không thể bỏ lỡ số ${i}.`,
        venue_id: venue.id,
        event_date: eventDate,
        doors_open: new Date(eventDate.getTime() - 7200000),
        cover_image: image,
        seat_map_svg: `<svg viewBox="0 0 800 600"><rect width="800" height="600" fill="#f0f0f0"/></svg>`,
        status: status,
        sale_start_date: saleStartDate,
        sale_end_date: saleEndDate,
        end_time: endTime,
        created_by: creator
      }
    }));
  }
  console.log('✅ Nạp thành công 20 Concerts');
  return created;
}

module.exports = { seedConcerts };
