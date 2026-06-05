async function seedUserProfiles(prisma, users) {
  console.log('⏳ Đang nạp User Profiles...');
  await prisma.user_profiles.createMany({
    data: [
      { user_id: users.admin.id, full_name: 'Quản Trị Viên', phone: '0901234567' },
      { user_id: users.organizer.id, full_name: 'Ban Tổ Chức Sự Kiện', phone: '0912345678' },
      { user_id: users.audience.id, full_name: 'Khách Hàng Mẫu', phone: '0923456789' }
    ]
  });
  console.log('✅ Nạp thành công User Profiles');
}

module.exports = { seedUserProfiles };
