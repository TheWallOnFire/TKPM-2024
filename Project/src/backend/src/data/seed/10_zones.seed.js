async function seedZones(prisma, concerts) {
  console.log('⏳ Đang nạp Zones...');
  
  const created = [];
  for (const concert of concerts) {
    const zonesToCreate = [
      { concert_id: concert.id, name: 'SVIP', color: '#FFD700', level: '1', side: 'CENTER' },
      { concert_id: concert.id, name: 'VIP TRÁI', color: '#FF7F50', level: '1', side: 'LEFT' },
      { concert_id: concert.id, name: 'VIP PHẢI', color: '#FF7F50', level: '1', side: 'RIGHT' },
      { concert_id: concert.id, name: 'GA', color: '#87CEFA', level: '2', side: 'CENTER' },
    ];
    
    for (const z of zonesToCreate) {
      created.push(await prisma.zones.create({ data: z }));
    }
  }

  console.log('✅ Nạp thành công Zones');
  return created;
}

module.exports = { seedZones };
