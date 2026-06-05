function getRandomItems(arr, count) {
  const shuffled = [...arr].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

async function seedConcertGenres(prisma, concerts, genres) {
  console.log('⏳ Đang nạp Concert Genres...');
  
  const data = [];
  for (const concert of concerts) {
    const selectedGenres = getRandomItems(genres, Math.floor(Math.random() * 2) + 1);
    for (const genre of selectedGenres) {
      data.push({ concert_id: concert.id, genre_id: genre.id });
    }
  }

  await prisma.concert_genres.createMany({ data });
  console.log('✅ Nạp thành công Concert Genres');
}

module.exports = { seedConcertGenres };
