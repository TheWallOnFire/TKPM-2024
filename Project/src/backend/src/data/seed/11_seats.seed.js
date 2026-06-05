async function seedSeats(prisma, zones) {
  console.log('⏳ Đang nạp Seats...');
  
  const data = [];
  for (const zone of zones) {
    // Để không làm chậm quá trình nạp dữ liệu (seed), chỉ tạo vài ghế tượng trưng cho mỗi zone
    const numSeats = 10;
    for (let i = 1; i <= numSeats; i++) {
      data.push({
        zone_id: zone.id,
        row: 'A',
        number: `${i}`,
        status: 'AVAILABLE'
      });
    }
  }

  await prisma.seats.createMany({ data });
  console.log('✅ Nạp thành công Seats');
}

module.exports = { seedSeats };
