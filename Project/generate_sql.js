const fs = require('fs');

const seedPath = 'data/seed.sql';
let seedSql = fs.readFileSync(seedPath, 'utf8');

let inserts = 'INSERT INTO guest_list (concert_id, guest_name, guest_email, guest_phone, sponsor_name, zone, status)\nVALUES\n';
for(let i=1; i<=100; i++) {
  const phone = '09' + String(Math.floor(Math.random() * 100000000)).padStart(8, '0');
  const zone = i % 10 === 0 ? 'SVIP' : 'VIP';
  const sponsor = 'Sponsor ' + ((i % 5) + 1);
  inserts += `  ('e0000000-0000-0000-0000-000000000001', 'Khách Mời ${i}', 'guest${i}@ticketbox.vn', '${phone}', '${sponsor}', '${zone}', 'APPROVED')${i===100 ? '' : ','}\n`;
}

// Add ON CONFLICT DO NOTHING
inserts += 'ON CONFLICT DO NOTHING;';

// Regex to replace the previous guest_list insert
const regex = /INSERT INTO guest_list[\s\S]*?ON CONFLICT DO NOTHING;/;

if (regex.test(seedSql)) {
  seedSql = seedSql.replace(regex, inserts);
  fs.writeFileSync(seedPath, seedSql);
  console.log('Đã cập nhật 100 dữ liệu mẫu vào file data/seed.sql');
} else {
  console.log('Không tìm thấy khối INSERT INTO guest_list trong seed.sql');
}
