const bcrypt = require('bcrypt');

async function seedUsers(prisma) {
  console.log('⏳ Đang nạp Users...');
  
  // Stronger password: Admin@2024
  const adminPasswordHash = await bcrypt.hash('Admin@2024', 10);
  // Stronger password: Checker@2024
  const checkerPasswordHash = await bcrypt.hash('Checker@2024', 10);
  // Stronger password: Audience@2024
  const audiencePasswordHash = await bcrypt.hash('Audience@2024', 10);
  
  const admin = await prisma.users.create({
    data: {
      email: 'admin@ticketbox.com',
      password_hash: adminPasswordHash,
      role: 'ADMIN',
      status: 'ACTIVE',
      is_verified: true,
    }
  });

  const checker = await prisma.users.create({
    data: {
      email: 'checker@ticketbox.com',
      password_hash: checkerPasswordHash,
      role: 'CHECKER',
      status: 'ACTIVE',
      is_verified: true,
    }
  });

  const audience = await prisma.users.create({
    data: {
      email: 'audience@ticketbox.com',
      password_hash: audiencePasswordHash,
      role: 'AUDIENCE',
      status: 'ACTIVE',
      is_verified: true,
    }
  });

  console.log('✅ Nạp thành công Users');
  return { admin, checker, audience };
}

module.exports = { seedUsers };
