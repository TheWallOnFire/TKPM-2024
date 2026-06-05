const bcrypt = require('bcrypt');

async function seedUsers(prisma) {
  console.log('⏳ Đang nạp Users...');
  const defaultPassword = await bcrypt.hash('admin123', 10);
  const userPassword = await bcrypt.hash('password123', 10);

  const admin = await prisma.users.create({
    data: {
      email: 'admin@ticketbox.vn',
      password_hash: defaultPassword,
      full_name: 'System Admin',
      phone: '0901234567',
      role: 'ADMIN',
      status: 'ACTIVE'
    }
  });

  const organizer = await prisma.users.create({
    data: {
      email: 'organizer@ticketbox.vn',
      password_hash: userPassword,
      full_name: 'Main Event Organizer',
      phone: '0901112233',
      role: 'ORGANIZER',
      status: 'ACTIVE'
    }
  });

  const audiences = [];
  for (let i = 1; i <= 10; i++) {
    const audience = await prisma.users.create({
      data: {
        email: `audience${i}@ticketbox.vn`,
        password_hash: userPassword,
        full_name: `Fan Hâm Mộ ${i}`,
        phone: `09099999${i.toString().padStart(2, '0')}`,
        role: 'AUDIENCE',
        status: 'ACTIVE'
      }
    });
    audiences.push(audience);
  }

  const checkers = [];
  for (let i = 1; i <= 5; i++) {
    const checker = await prisma.users.create({
      data: {
        email: `checker${i}@ticketbox.vn`,
        password_hash: userPassword,
        full_name: `Nhân viên Soát vé ${i}`,
        phone: `09088888${i.toString().padStart(2, '0')}`,
        role: 'CHECKER',
        status: 'ACTIVE'
      }
    });
    checkers.push(checker);
  }

  console.log(`✅ Nạp thành công 1 Admin, 1 Organizer, ${audiences.length} Audiences, ${checkers.length} Checkers.`);
  return { admin, organizer, audiences, checkers };
}

module.exports = { seedUsers };
