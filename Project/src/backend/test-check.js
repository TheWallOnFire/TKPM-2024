const { Guest } = require('./src/models');
(async () => {
  const guests = await Guest.findAll();
  console.log(`Guests found in DB: ${guests.length}`);
  console.log(guests.map(g => ({ name: g.name, isConfirmed: g.isConfirmed })));
  process.exit(0);
})();
