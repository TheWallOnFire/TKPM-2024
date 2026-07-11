const express = require('express');
const router = express.Router();
const artistController = require('./artist.controller');
const { authenticateToken, authorize } = require('../../middleware/auth.middleware');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, '../../../uploads/pdfs');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `artist-${req.params.id}-${Date.now()}.pdf`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const isPdf = file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf');
    if (isPdf) cb(null, true);
    else cb(new Error('Only PDF files are allowed!'), false);
  }
});

// Artist routes
/**
 * @openapi
 * /api/artists:
 *   get:
 *     summary: Lấy danh sách nghệ sĩ
 *     tags: [General - Concert]
 *     responses:
 *       200:
 *         description: OK
 *   post:
 *     summary: Tạo nghệ sĩ mới
 *     tags: [General - Concert]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       201:
 *         description: Created
 */
router.get('/', artistController.listArtists);
router.post('/', authenticateToken, authorize('ADMIN', 'ORGANIZER'), artistController.createArtist);

/**
 * @openapi
 * /api/artists/{id}:
 *   put:
 *     summary: Cập nhật thông tin nghệ sĩ
 *     tags: [General - Concert]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: OK
 *   get:
 *     summary: Xem chi tiết nghệ sĩ
 *     tags: [General - Concert]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: OK
 */
router.put('/:id', authenticateToken, authorize('ADMIN', 'ORGANIZER'), artistController.updateArtist);
router.get('/:id', artistController.getArtist);

/**
 * @openapi
 * /api/artists/{id}/upload-pdf:
 *   post:
 *     summary: Upload file Presskit (PDF) cho nghệ sĩ để AI xử lý
 *     tags: [General - Concert]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       202:
 *         description: Accepted
 */
router.post('/:id/upload-pdf', authenticateToken, authorize('ADMIN', 'ORGANIZER'), upload.single('pdf'), artistController.uploadPdf);

router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  }
  if (err) {
    return res.status(400).json({ error: err.message });
  }
  next();
});

module.exports = router;
