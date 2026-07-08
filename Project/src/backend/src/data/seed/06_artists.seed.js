async function seedArtists(prisma) {

  const ARTISTS = [
    'Sơn Tùng M-TP', 'Đen Vâu', 'Hồ Ngọc Hà', 'Mỹ Tâm', 'Noo Phước Thịnh',
    'Đông Nhi', 'Bích Phương', 'Vũ Cát Tường', 'Tóc Tiên', 'Hoàng Thuỳ Linh',
    'Binz', 'Karik', 'Suboi', 'JustaTee', 'Rhymastic',
    'Soobin', 'Trúc Nhân', 'Mono', 'HIEUTHUHAI', 'Amee',
    'Phương Ly', 'Trọng Hiếu', 'Min', 'Erik', 'Đức Phúc'
  ];

  console.log(`⏳ Đang nạp ${ARTISTS.length} Artists...`);

  const artistAvatars = {
    'Sơn Tùng M-TP': 'https://blog.vn.revu.net/wp-content/uploads/2025/09/anh-son-tung-mtp-thumb.jpg',
    'Đen Vâu': 'https://tudienwiki.com/wp-content/uploads/2021/05/Den-Vau.jpg',
    'Hồ Ngọc Hà': 'https://cafefcdn.com/203337114487263232/2023/6/28/2412hongocha30-1687859593297126158495-1687916601067-1687916601415880421592.jpeg',
    'Mỹ Tâm': 'https://cafefcdn.com/thumb_w/640/203337114487263232/2024/6/10/2222-1665591777-17180629328521217121573-0-0-1200-1920-crop-17180629604641511066820.jpg',
    'Noo Phước Thịnh': 'https://heucollege.edu.vn/upload/2025/02/hinh-anh-cua-noo-phuoc-thinh-003.webp',
    'Đông Nhi': 'https://kenh14cdn.com/2018/10/1/batchtn23870-15384123310741069596354.jpg',
    'Bích Phương': 'https://khoanhmoi.com/wp-content/uploads/2025/10/bich-phuong-1.webp',
    'Vũ Cát Tường': 'https://kenh14cdn.com/thumb_w/600/2016/photo-2-1451959878318.jpg',
    'Tóc Tiên': 'https://thanhnien.mediacdn.vn/Uploaded/caotung/2022_11_04/2710-avatar-all-723.png',
    'Hoàng Thuỳ Linh': 'https://giadinh.mediacdn.vn/zoom/660_413/296230595582509056/2023/9/17/avatar1694949802764-16949498030891259524315.jpg',
    'Binz': 'http://streetvibe.vn/wp-content/uploads/2021/05/img_6074-1.jpg',
    'Karik': 'https://thanhnien.mediacdn.vn/Uploaded/nhuvnq/2022_11_29/fa-avatar-2022-disney17337-2-8061.jpg',
    'Suboi': 'https://image-cdn.nct.vn/singer/avatar/2018/07/19/8/1/6/a/1531989394829_600.jpg',
    'JustaTee': 'https://image-cdn.nct.vn/singer/avatar/2025/07/07/r/o/d/B/1751856991637_600.jpg',
    'Rhymastic': 'https://cdnphoto.dantri.com.vn/pQ6XrQlcva8hRwPgutrmv3Xgfzo=/thumb_w/1020/2025/12/15/rhymasticjpg-1765802276983.jpg',
    'Soobin': 'https://heucollege.edu.vn/upload/2025/02/anh-soobin-hoang-son-009.webp',
    'Trúc Nhân': 'https://cdn2.tuoitre.vn/471584752817336320/2026/1/19/trucnhan1-17688068254101073439532.jpg',
    'Mono': 'https://commons.wikimedia.org/wiki/Special:FilePath/Mono_singer.jpg',
    'HIEUTHUHAI': 'https://thichtrangtri.com/wp-content/uploads/2025/04/anh-hieuthuhai-ngau-16.jpg',
    'Amee': 'https://and.edu.vn/upload/2025/10/amee-005.webp',
    'Phương Ly': 'https://photo-zmp3.zmdcdn.me/avatars/f/2/0/6/f206a4616c8df1652ad6661c9a601165.jpg',
    'Trọng Hiếu': 'https://cdn.tuoitre.vn/thumb_w/730/471584752817336320/2023/1/28/trong-hieu-1-16748970289971757857143.jpg',
    'Min': 'https://commons.wikimedia.org/wiki/Special:FilePath/Min_singer.jpg',
    'Erik': 'https://commons.wikimedia.org/wiki/Special:FilePath/Erik_singer.jpg',
    'Đức Phúc': 'https://khoanhmoi.com/wp-content/uploads/2025/12/duc-phuc-1.webp'
  };

  const created = [];
  for (let i = 0; i < ARTISTS.length; i++) {
    created.push(await prisma.artists.create({
      data: {
        name: ARTISTS[i],
        bio: 'Chưa có thông tin.',
        avatar: artistAvatars[ARTISTS[i]] || null
      }
    }));
  }
  console.log(`✅ Nạp thành công ${created.length} Artists`);
  return created;
}

module.exports = { seedArtists };
