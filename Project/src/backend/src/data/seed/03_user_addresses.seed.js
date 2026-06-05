async function seedUserAddresses(prisma, users) {
  console.log('⏳ Đang nạp User Addresses...');
  await prisma.user_addresses.createMany({
    data: [
      { user_id: users.admin.id, address: '123 Đường Số 1', city: 'Hà Nội', is_default: true },
      { user_id: users.organizer.id, address: '456 Đường Nguyễn Huệ', city: 'Hồ Chí Minh', is_default: true },
      { user_id: users.audience.id, address: '789 Đường Lê Lợi', city: 'Đà Nẵng', is_default: true }
    ]
  });
  console.log('✅ Nạp thành công User Addresses');
}

module.exports = { seedUserAddresses };
