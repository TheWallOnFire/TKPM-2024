const fs = require('fs');
const { Artist } = require('../../models');

function removeUploadedFile(filePath) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (err) {
    console.warn('[Artist Controller] Failed to delete uploaded PDF:', err.message);
  }
}

exports.createArtist = async (req, res) => {
  try {
    const { name, bio, avatar } = req.body;
    if (name === undefined) {
      return res.status(400).json({ error: 'Tên nghệ sĩ là bắt buộc.' });
    }

    const artist = await Artist.create({
      name,
      bio,
      avatar
    });

    return res.status(201).json({ message: 'Tạo nghệ sĩ thành công', artist });
  } catch (err) {
    console.error('[Artist Controller] Create error:', err);
    return res.status(500).json({ error: 'Lỗi server khi tạo nghệ sĩ.' });
  }
};

exports.updateArtist = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, bio, avatar } = req.body;

    const artist = await Artist.findByPk(id);
    if (!artist) {
      return res.status(404).json({ error: 'Nghệ sĩ không tồn tại.' });
    }

    if (name !== undefined) artist.name = name;
    if (bio !== undefined) artist.bio = bio;
    if (avatar !== undefined) artist.avatar = avatar;
    artist.updatedAt = new Date();

    await artist.save();

    return res.json({ message: 'Cập nhật nghệ sĩ thành công', artist });
  } catch (err) {
    console.error('[Artist Controller] Update error:', err);
    return res.status(500).json({ error: 'Lỗi server khi cập nhật nghệ sĩ.' });
  }
};

exports.getArtist = async (req, res) => {
  try {
    const { id } = req.params;
    const prisma = require('../../config/prisma');
    
    const artist = await prisma.artists.findUnique({
      where: { id },
      include: {
        concert_artists: {
          include: {
            concerts: {
              select: {
                id: true,
                title: true,
                status: true,
                event_date: true,
                cover_image: true,
                venues: { select: { name: true } }
              }
            }
          }
        }
      }
    });
    
    if (!artist) {
      return res.status(404).json({ error: 'Nghệ sĩ không tồn tại.' });
    }

    const formattedArtist = {
      id: artist.id,
      name: artist.name,
      bio: artist.bio,
      avatar: artist.avatar,
      pdfUrl: artist.pdf_url,
      concerts: artist.concert_artists.map(ca => ca.concerts)
    };

    return res.json({ artist: formattedArtist });
  } catch (err) {
    console.error('[Artist Controller] Get detail error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy chi tiết nghệ sĩ.' });
  }
};

exports.uploadPdf = async (req, res) => {
  const artistId = req.params.id;
  const file = req.file;

  if (!file) {
    return res.status(400).json({ error: 'Missing PDF file. Please upload using the field name "pdf".' });
  }

  try {
    const artist = await Artist.findByPk(artistId);
    if (!artist) {
      removeUploadedFile(file.path);
      return res.status(404).json({ error: `Artist with ID ${artistId} not found` });
    }

    const { aiQueue } = require('../../config/queue');
    const job = await aiQueue.add('process-pdf-bio', {
      filePath: file.path,
      artistId: artist.id
    });

    console.log(`[Artist Controller] Added PDF processing job ${job.id} for artist ${artist.id}`);

    return res.status(202).json({
      message: 'Hồ sơ nghệ sĩ (PDF) đã tải lên thành công. Đang tiến hành xử lý ngầm bằng AI...',
      artistId: artist.id,
      jobId: job.id
    });
  } catch (err) {
    removeUploadedFile(file?.path);
    console.error('[Artist Controller] Error uploading PDF:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};

/**
 * GET /api/artists
 * Lấy danh sách nghệ sĩ trực tiếp từ bảng artists
 */
exports.listArtists = async (req, res) => {
  const prisma = require('../../config/prisma');
  const {
    search,
    sortBy = 'name',
    sortOrder = 'asc',
    page = 1,
    limit = 20
  } = req.query;

  const parsedPage = parseInt(page) || 1;
  const parsedLimit = parseInt(limit) || 20;
  const offset = (parsedPage - 1) * parsedLimit;

  try {
    const whereClause = {};

    if (search) {
      whereClause.name = { contains: search, mode: 'insensitive' };
    }

    const [count, rows] = await Promise.all([
      prisma.artists.count({ where: whereClause }),
      prisma.artists.findMany({
        where: whereClause,
        include: {
          _count: {
            select: { concert_artists: true }
          },
          concert_artists: {
            include: {
              concerts: {
                select: { id: true, title: true, status: true, event_date: true }
              }
            },
            take: 5
          }
        },
        orderBy: { [sortBy]: sortOrder.toLowerCase() === 'desc' ? 'desc' : 'asc' },
        skip: offset,
        take: parsedLimit
      })
    ]);

    const formattedRows = rows.map(r => ({
      id: r.id,
      name: r.name,
      bio: r.bio,
      avatar: r.avatar,
      concertCount: r._count.concert_artists,
      concerts: r.concert_artists.map(ca => ca.concerts)
    }));

    return res.json({
      artists: formattedRows,
      pagination: {
        total: count,
        page: parsedPage,
        limit: parsedLimit,
        totalPages: Math.ceil(count / parsedLimit)
      }
    });
  } catch (err) {
    console.error('[Artist] List Artists error:', err);
    return res.status(500).json({ error: 'Lỗi server khi lấy danh sách nghệ sĩ.' });
  }
};
