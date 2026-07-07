async function seedArtists(prisma) {
  console.log('⏳ Đang nạp 20 Artists...');
  const ARTISTS = [
    'Sơn Tùng M-TP', 'Đen Vâu', 'Hồ Ngọc Hà', 'Mỹ Tâm', 'Noo Phước Thịnh',
    'Đông Nhi', 'Bích Phương', 'Vũ Cát Tường', 'Tóc Tiên', 'Hoàng Thuỳ Linh',
    'Binz', 'Karik', 'Suboi', 'JustaTee', 'Rhymastic',
    'Soobin', 'Trúc Nhân', 'Mono', 'HIEUTHUHAI', 'Amee',
    'Phương Ly', 'Trọng Hiếu', 'Min', 'Erik', 'Đức Phúc'
  ];
  const created = [];
  for (let i = 0; i < 20; i++) {
    created.push(await prisma.artists.create({
      data: {
        name: ARTISTS[i],
        bio: 'Chưa có thông tin.',
        avatar: null
      }
    }));
  }
  console.log('✅ Nạp thành công 20 Artists');
  return created;
}

module.exports = { seedArtists };
