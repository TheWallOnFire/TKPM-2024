const fs = require('fs');
const pdfParse = require('pdf-parse');
const { Artist } = require('../models');

function cleanPdfText(rawText = '') {
  return String(rawText)
    .normalize('NFKC')
    .split('\u0000').join(' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 12000);
}

function buildPrompt({ artistName, cleanText }) {
  return [
    'Bạn là biên tập viên nội dung concert.',
    'Hồ sơ/press kit bên dưới có thể bằng tiếng Việt hoặc tiếng Anh, thông tin có thể không theo thứ tự và có thể có lỗi OCR.',
    `Tên nghệ sĩ hiện có trong hệ thống: "${artistName || ''}". Nếu tên trong PDF bị lỗi, thiếu hoặc mâu thuẫn, không tự sửa bừa tên; chỉ viết bio dựa trên thông tin chắc chắn.`,
    'Hãy viết một đoạn giới thiệu ngắn gọn bằng tiếng Việt, tối đa 150 từ, giọng chuyên nghiệp và thân thiện.',
    'Chỉ dùng thông tin có trong hồ sơ hoặc tên nghệ sĩ hiện có. Không bịa thành tích, giải thưởng, số liệu hoặc thông tin cá nhân.',
    'Nếu dữ liệu quá ít, hãy tạo đoạn giới thiệu trung tính và ghi rõ hồ sơ chưa cung cấp đủ chi tiết nổi bật.',
    'Không dùng markdown, không tiêu đề, không trả JSON.',
    '',
    'Nội dung trích xuất từ PDF:',
    cleanText || '(Không trích xuất được văn bản rõ ràng từ PDF.)'
  ].join('\n');
}

function buildFallbackBio({ artistName, cleanText }) {
  const excerpt = cleanText
    .split(/\s+/)
    .slice(0, 60)
    .join(' ')
    .trim();

  if (excerpt) {
    return `[Giới thiệu tạo tự động] ${artistName || 'Nghệ sĩ'} là nghệ sĩ tham gia concert. Hệ thống đã trích xuất được một phần thông tin từ hồ sơ: ${excerpt}. Vui lòng kiểm tra và chỉnh sửa lại để đảm bảo nội dung chính xác trước khi công bố.`;
  }

  return `[Giới thiệu tạo tự động] ${artistName || 'Nghệ sĩ'} là nghệ sĩ tham gia concert. PDF chưa cung cấp đủ văn bản rõ ràng để tạo tiểu sử chi tiết, vui lòng bổ sung hoặc chỉnh sửa lại thông tin trước khi công bố.`;
}

function extractGeminiText(responseBody) {
  return responseBody?.candidates?.[0]?.content?.parts
    ?.map(part => part.text)
    .filter(Boolean)
    .join('\n')
    .trim();
}

async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function generateWithGemini(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'YOUR_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured.');
  }

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  let lastError;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.35,
            maxOutputTokens: 512
          }
        })
      });

      if (!response.ok) {
        throw new Error(`Gemini API returned HTTP ${response.status}: ${await response.text()}`);
      }

      const body = await response.json();
      const bio = extractGeminiText(body);
      if (!bio) {
        throw new Error('Gemini API returned an empty bio.');
      }

      return bio.replace(/\s+/g, ' ').trim();
    } catch (err) {
      lastError = err;
      if (attempt < 3) {
        await sleep(1000 * attempt);
      }
    }
  }

  throw lastError;
}

async function invalidateArtistConcertCaches(artist, redis) {
  if (typeof artist?.getConcerts === 'function') {
    const concerts = await artist.getConcerts({ attributes: ['id'] });
    for (const concert of concerts) {
      await redis.del(`concerts:detail:${concert.id}`);
    }
  }

  if (typeof redis?.keys === 'function') {
    const listKeys = await redis.keys('concerts:list:*');
    if (listKeys.length > 0) {
      await redis.del(...listKeys);
    }
  }
}

async function processArtistPdf({ filePath, artistId, redis }) {
  const artist = await Artist.findByPk(artistId);
  if (!artist) {
    throw new Error(`Artist ${artistId} not found in database.`);
  }

  let cleanText = '';
  try {
    const dataBuffer = fs.readFileSync(filePath);
    const pdfData = await pdfParse(dataBuffer);
    cleanText = cleanPdfText(pdfData.text || '');
  } catch (err) {
    console.warn(`[AI Bio] PDF text extraction failed for artist ${artistId}:`, err.message);
  }

  let source = 'gemini';
  let bio;
  try {
    bio = await generateWithGemini(buildPrompt({ artistName: artist.name, cleanText }));
  } catch (err) {
    source = 'fallback';
    console.warn(`[AI Bio] Gemini unavailable, using fallback: ${err.message}`);
    bio = buildFallbackBio({ artistName: artist.name, cleanText });
  }

  await Artist.update(
    { bio, updatedAt: new Date() },
    { where: { id: artistId } }
  );
  await invalidateArtistConcertCaches(artist, redis);

  return { success: true, bio, source };
}

module.exports = {
  cleanPdfText,
  buildFallbackBio,
  processArtistPdf
};
