function getRandomItems(arr, count) {
  const shuffled = [...arr].sort(() => 0.5 - Math.random());
  return shuffled.slice(0, count);
}

async function seedConcertArtists(prisma, concerts, artists) {
  console.log('⏳ Đang nạp Concert Artists...');

  const data = [];
  for (const concert of concerts) {
    const numArtists = Math.floor(Math.random() * 3) + 3; // 3 to 5 artists per concert
    const selectedArtists = getRandomItems(artists, numArtists);

    for (const artist of selectedArtists) {
      data.push({ concert_id: concert.id, artist_id: artist.id });
    }
  }

  await prisma.concert_artists.createMany({ data });
  console.log('✅ Nạp thành công Concert Artists');
}

module.exports = { seedConcertArtists };
