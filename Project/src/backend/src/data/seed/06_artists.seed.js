async function seedArtists(prisma) {
  console.log('⏳ Đang nạp 20 Artists...');
  const ARTISTS = [
    'Sơn Tùng M-TP', 'Đen Vâu', 'Hồ Ngọc Hà', 'Mỹ Tâm', 'Noo Phước Thịnh',
    'Đông Nhi', 'Bích Phương', 'Vũ Cát Tường', 'Tóc Tiên', 'Hoàng Thuỳ Linh',
    'Binz', 'Karik', 'Suboi', 'JustaTee', 'Rhymastic',
    'Soobin', 'Trúc Nhân', 'Mono', 'HIEUTHUHAI', 'Amee',
    'Phương Ly', 'Trọng Hiếu', 'Min', 'Erik', 'Đức Phúc'
  ];
  const IMAGES = [
    'https://images.unsplash.com/photo-1540520857313-2d2c1840cb0d?q=80&w=2070',
    'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?q=80&w=2070',
    'https://images.unsplash.com/photo-1493225457124-a1a2a5f5f4a7?q=80&w=2070'
  ];

  const created = [];
  for (let i = 0; i < 20; i++) {
    created.push(await prisma.artists.create({
      data: {
        name: ARTISTS[i],
        bio: `Là một nghệ sĩ tài năng và đầy tâm huyết, ${ARTISTS[i]} đã chinh phục hàng triệu khán giả bằng chất giọng đặc trưng và phong cách trình diễn vô cùng cuốn hút. Những sản phẩm âm nhạc được đầu tư kỹ lưỡng cùng sự cống hiến không mệt mỏi đã giúp tên tuổi của ${ARTISTS[i]} khẳng định vị thế vững chắc, để lại nhiều dấu ấn sâu sắc trong bản đồ âm nhạc Việt Nam hiện đại.`,
        avatar: IMAGES[Math.floor(Math.random() * IMAGES.length)]
      }
    }));
  }
  console.log('✅ Nạp thành công 20 Artists');
  return created;
}

module.exports = { seedArtists };
