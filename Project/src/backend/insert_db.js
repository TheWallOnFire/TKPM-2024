const { GuestList, sequelize } = require('./src/models');
const fs = require('fs');
const path = require('path');

async function insertGuests() {
  try {
    await sequelize.authenticate();
    console.log('Kết nối database thành công.');

    const csvData = fs.readFileSync(path.join(__dirname, '../../data/sample_guests.csv'), 'utf8');
    const lines = csvData.trim().split('\n').slice(1);
    
    const guests = lines.map(line => {
      const [guestName, guestEmail, guestPhone, sponsorName, zone] = line.split(',');
      return {
        concertId: 'e0000000-0000-0000-0000-000000000001',
        guestName,
        guestEmail: guestEmail.trim(),
        guestPhone: guestPhone.trim(),
        sponsorName: sponsorName.trim(),
        zone: zone.trim(),
        status: 'APPROVED'
      };
    });

    await GuestList.bulkCreate(guests, { ignoreDuplicates: true });
    console.log('Đã insert thành công 100 khách mời vào DB (bỏ qua nếu đã tồn tại).');
    process.exit(0);
  } catch (err) {
    console.error('Lỗi khi insert vào DB:', err);
    process.exit(1);
  }
}

insertGuests();
