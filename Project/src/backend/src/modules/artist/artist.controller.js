const { Artist } = require('../../models');

exports.createArtist = async (req, res) => {
  try {
    const { name, bio, avatar } = req.body;
    if (!name) {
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

    if (name) artist.name = name;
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
    const artist = await Artist.findByPk(id);
    
    if (!artist) {
      return res.status(404).json({ error: 'Nghệ sĩ không tồn tại.' });
    }

    return res.json({ artist });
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
      jobId: job.id
    });
  } catch (err) {
    console.error('[Artist Controller] Error uploading PDF:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};
