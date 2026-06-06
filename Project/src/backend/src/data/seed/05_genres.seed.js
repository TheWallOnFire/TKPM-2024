async function seedGenres(prisma) {
  console.log('⏳ Đang nạp Genres...');
  const genresData = ['Pop', 'Rap', 'Hip Hop', 'Ballad', 'Indie', 'R&B', 'EDM', 'Rock', 'Jazz', 'Classical'];
  
  const created = [];
  for (const name of genresData) {
    created.push(await prisma.genres.create({ data: { name } }));
  }
  console.log('✅ Nạp thành công Genres');
  return created;
}

module.exports = { seedGenres };
