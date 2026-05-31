const fs = require('fs');
let csv = 'guest_name,guest_email,guest_phone,sponsor_name,zone\n';
for(let i=1; i<=100; i++) {
  const phone = '09' + String(Math.floor(Math.random() * 100000000)).padStart(8, '0');
  const zone = i % 10 === 0 ? 'SVIP' : 'VIP';
  const sponsor = 'Sponsor ' + ((i % 5) + 1);
  csv += `Khách Mời ${i},guest${i}@ticketbox.vn,${phone},${sponsor},${zone}\n`;
}
fs.writeFileSync('data/sample_guests.csv', csv);
console.log('Tạo thành công data/sample_guests.csv với 100 dòng!');
