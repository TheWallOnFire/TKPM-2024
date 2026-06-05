function getRandomDate(start, end) {
  return new Date(start.getTime() + Math.random() * (end.getTime() - start.getTime()));
}

async function seedTicketTypes(prisma, concerts, zones) {
  console.log('⏳ Đang nạp Ticket Types...');
  
  const data = [];
  for (const concert of concerts) {
    const concertZones = zones.filter(z => z.concert_id === concert.id);
    
    for (const zone of concertZones) {
      let price = 500000;
      if (zone.name === 'SVIP') price = 3000000;
      if (zone.name.includes('VIP')) price = 1500000;
      
      const totalQuantity = 100;
      
      data.push({
        concert_id: concert.id,
        name: `Vé ${zone.name}`,
        price: price,
        total_quantity: totalQuantity,
        max_per_user: 4,
        sale_start: concert.sale_start_date,
        sale_end: concert.sale_end_date,
        zone_id: zone.id,
        benefits: zone.name === 'SVIP' ? 'Gặp gỡ nghệ sĩ, Tặng kèm áo thun' : ''
      });
    }
  }

  await prisma.ticket_types.createMany({ data });
  console.log('✅ Nạp thành công Ticket Types');
}

module.exports = { seedTicketTypes };
