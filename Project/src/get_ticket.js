const { Ticket } = require('./backend/src/models');
const QRCode = require('qrcode');

async function main() {
  const ticket = await Ticket.findOne({
    where: { status: 'UNUSED' }
  });

  if (!ticket) {
    console.log('No UNUSED ticket found.');
    process.exit(1);
  }

  console.log('Found ticket:', ticket.qrCode);
  
  await QRCode.toFile('./test_qr.png', ticket.qrCode, {
    width: 300,
    color: { dark: '#000', light: '#fff' }
  });
  console.log('QR Code generated at ./test_qr.png');
  process.exit(0);
}

main().catch(console.error);
