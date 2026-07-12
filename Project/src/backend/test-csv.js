const path = require('path');
const fs = require('fs');
const { Concert, Guest } = require('./src/models');
const { guestImportQueue } = require('./src/config/queue');

(async () => {
  try {
    console.log('1. Finding a concert in DB...');
    const concert = await Concert.findOne();
    if (!concert) {
      console.log('No concert found in DB. Cannot test. Please ensure there is at least 1 concert.');
      process.exit(1);
    }
    const concertTitle = concert.title;
    const concertId = concert.id;
    console.log(`Found Concert Title: ${concertTitle}`);

    console.log('2. Updating guest_1.csv with this Concert Title...');
    const csvPath = path.join(__dirname, 'uploads/guests/guest_1.csv');
    if (!fs.existsSync(csvPath)) {
      console.log(`File not found: ${csvPath}`);
      process.exit(1);
    }
    
    const content = fs.readFileSync(csvPath, 'utf8');
    const lines = content.split('\n');
    lines[0] = concertTitle;
    fs.writeFileSync(csvPath, lines.join('\n'));
    console.log('CSV updated.');

    console.log('3. Triggering scan-csv-folder job...');
    require('./src/workers/index.js');
    
    await guestImportQueue.add('scan-csv-folder', {});
    console.log('Job triggered. Waiting 3 seconds for worker to process...');
    
    setTimeout(async () => {
      console.log('\n4. Checking Guest DB...');
      const guests = await Guest.findAll({ where: { concertId } });
      console.log(`Guests found in DB: ${guests.length}`);
      console.log(guests.map(g => ({ name: g.name, isConfirmed: g.isConfirmed })));
      process.exit(0);
    }, 3000);

  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
