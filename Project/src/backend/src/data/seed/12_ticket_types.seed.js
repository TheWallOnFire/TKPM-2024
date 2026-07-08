async function seedTicketTypes(prisma, concerts, zones) {
  console.log('⏳ Đang nạp Ticket Types...');
  
  const data = [];
  for (const concert of concerts) {
    const concertZones = zones.filter(z => z.concert_id === concert.id);
    
    for (const zone of concertZones) {
      let price = 500000;
      let benefits = '';
      if (zone.name === 'SVIP') { price = 3000000; benefits = 'Khu vực sát sân khấu, gặp gỡ nghệ sĩ, tặng áo thun'; }
      if (zone.name === 'VIP') { price = 2000000; benefits = 'Khu vực tầm nhìn đẹp nhất'; }
      if (zone.name === 'CAT1') { price = 1500000; benefits = 'Khu vực CAT 1, cánh trái'; }
      if (zone.name === 'CAT2') { price = 1500000; benefits = 'Khu vực CAT 2, cánh phải'; }
      if (zone.name === 'GA') { price = 800000; benefits = 'Khu vực đứng chung'; }
      
      const totalQuantity = 100 + Math.floor(Math.random() * 400);
      const maxPerUser = Math.floor(Math.random() * 6) + 1; // Random 1 to 6 tickets
      
      data.push({
        concert_id: concert.id,
        name: `Vé ${zone.name}`,
        price: price,
        total_quantity: totalQuantity,
        max_per_user: maxPerUser,
        sale_start: concert.sale_start_date,
        sale_end: concert.sale_end_date,
        zone_id: zone.name, // Use the string literal like 'SVIP', 'VIP' to match the SeatMap layout
        benefits: benefits
      });
    }
  }

  await prisma.ticket_types.createMany({ data });
  console.log('✅ Nạp thành công Ticket Types');
}

module.exports = { seedTicketTypes };
