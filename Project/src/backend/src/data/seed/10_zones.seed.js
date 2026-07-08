async function seedZones(prisma, concerts) {
  console.log('⏳ Đang nạp Zones...');
  
  const created = [];
  for (const concert of concerts) {
    const zonesToCreate = [
      { concert_id: concert.id, name: 'SVIP', color: '#ec4899', level: '1', side: 'CENTER' },
      { concert_id: concert.id, name: 'VIP', color: '#f59e0b', level: '1', side: 'CENTER' },
      { concert_id: concert.id, name: 'CAT1', color: '#06b6d4', level: '1', side: 'LEFT' },
      { concert_id: concert.id, name: 'CAT2', color: '#10b981', level: '1', side: 'RIGHT' },
      { concert_id: concert.id, name: 'GA', color: '#8b5cf6', level: '2', side: 'CENTER' },
    ];
    
    for (const z of zonesToCreate) {
      created.push(await prisma.zones.create({ data: z }));
    }
  }

  console.log('✅ Nạp thành công Zones');
  return created;
}

module.exports = { seedZones };
