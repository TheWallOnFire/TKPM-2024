const bcrypt = require('bcrypt');

async function seedUsers(prisma) {
  console.log('⏳ Đang nạp Users...');
  const passwordHash = await bcrypt.hash('123456', 10);
  
  const admin = await prisma.users.create({
    data: {
      email: 'admin@ticketbox.com',
      password_hash: passwordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
      is_verified: true,
    }
  });

  const organizer = await prisma.users.create({
    data: {
      email: 'organizer@ticketbox.com',
      password_hash: passwordHash,
      role: 'ORGANIZER',
      status: 'ACTIVE',
      is_verified: true,
    }
  });

  const audience = await prisma.users.create({
    data: {
      email: 'audience@ticketbox.com',
      password_hash: passwordHash,
      role: 'AUDIENCE',
      status: 'ACTIVE',
      is_verified: true,
    }
  });

  console.log('✅ Nạp thành công Users');
  return { admin, organizer, audience };
}

module.exports = { seedUsers };
