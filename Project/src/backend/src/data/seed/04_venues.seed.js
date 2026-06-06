async function seedVenues(prisma) {
  console.log('⏳ Đang nạp Venues...');
  const venuesData = [
    { name: 'Sân vận động Mỹ Đình', address: 'Số 1 Lê Đức Thọ, Nam Từ Liêm', city: 'Hà Nội', capacity: 40000 },
    { name: 'Nhà hát Hòa Bình', address: '240 Đường 3 Tháng 2, Phường 12, Quận 10', city: 'TP.HCM', capacity: 2500 },
    { name: 'SECC Quận 7', address: '799 Nguyễn Văn Linh, Tân Phú, Quận 7', city: 'TP.HCM', capacity: 10000 },
    { name: 'Sân vận động Quân khu 7', address: '2 Phổ Quang, Phường 2, Tân Bình', city: 'TP.HCM', capacity: 25000 },
    { name: 'Cung Văn hóa Hữu nghị Việt Xô', address: '91 Trần Hưng Đạo, Hoàn Kiếm', city: 'Hà Nội', capacity: 1200 }
  ];

  const created = [];
  for (const v of venuesData) {
    created.push(await prisma.venues.create({ data: v }));
  }
  console.log('✅ Nạp thành công Venues');
  return created;
}

module.exports = { seedVenues };
