const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const concertController = require('./concert.controller');
const { authenticateToken, authorize } = require('../../middleware/auth.middleware');

// Ensure uploads folder exists
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${file.fieldname}-${Date.now()}${ext}`);
  }
});

// File filter (optional but good practice)
const fileFilter = (req, file, cb) => {
  if (file.fieldname === 'pdf') {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed for artist bio'), false);
    }
  } else if (file.fieldname === 'csv') {
    // Some platforms report CSV as text/csv, application/vnd.ms-excel, or text/plain
    if (['text/csv', 'application/vnd.ms-excel', 'text/plain'].includes(file.mimetype) || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed for guest list'), false);
    }
  } else {
    cb(null, true);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// ========== Public Routes ==========

/**
 * @openapi
 * /api/concerts:
 *   get:
 *     summary: Danh sách concerts (public, cached)
 *     tags: [General - Concert]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Danh sách concerts với phân trang
 */
router.get('/', concertController.listConcerts);

/**
 * @openapi
 * /api/concerts/{id}:
 *   get:
 *     summary: Chi tiết concert (public, cached)
 *     tags: [General - Concert]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Chi tiết concert kèm ticket types
 *       404:
 *         description: Không tìm thấy concert
 */
router.get('/:id', concertController.getConcert);

/**
 * @openapi
 * /api/concerts/{id}/ticket-types:
 *   get:
 *     summary: Lấy trạng thái vé theo thời gian thực (dành cho polling)
 *     tags: [General - Concert]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Mảng các loại vé và số lượng còn lại
 *       404:
 *         description: Không tìm thấy concert
 */
router.get('/:id/ticket-types', concertController.getTicketTypes);

// ========== Admin Routes ==========

/**
 * @openapi
 * /api/concerts:
 *   post:
 *     summary: Tạo concert mới (ADMIN only)
 *     tags: [Admin - Concert]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [title, venue, eventDate, saleStartDate]
 *             properties:
 *               title:
 *                 type: string
 *               venue:
 *                 type: string
 *               eventDate:
 *                 type: string
 *                 format: date-time
 *               saleStartDate:
 *                 type: string
 *                 format: date-time
 *               ticketTypes:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     name:
 *                       type: string
 *                     price:
 *                       type: number
 *                     totalQuantity:
 *                       type: integer
 *                     maxPerUser:
 *                       type: integer
 *                     zoneId:
 *                       type: string
 *     responses:
 *       201:
 *         description: Concert đã tạo
 */
router.post('/', authenticateToken, authorize('ADMIN', 'ORGANIZER'), concertController.createConcert);

/**
 * @openapi
 * /api/concerts/{id}:
 *   put:
 *     summary: Cập nhật concert (ADMIN only)
 *     tags: [Admin - Concert]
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
 *         description: Concert đã cập nhật
 */
router.put('/:id', authenticateToken, authorize('ADMIN', 'ORGANIZER'), concertController.updateConcert);

/**
 * @openapi
 * /api/concerts/{id}:
 *   delete:
 *     summary: Hủy concert (ADMIN only)
 *     tags: [Admin - Concert]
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
 *         description: Concert đã hủy
 */
router.delete('/:id', authenticateToken, authorize('ADMIN', 'ORGANIZER'), concertController.deleteConcert);

// ========== Admin/Checker Routes ==========

/**
 * @openapi
 * /api/concerts/{id}/guests:
 *   get:
 *     summary: Danh sách khách mời (ADMIN, CHECKER)
 *     tags: [Admin - Concert]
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
 *         description: Danh sách khách mời
 */
router.get('/:id/guests', authenticateToken, authorize('ADMIN', 'ORGANIZER', 'CHECKER'), concertController.getGuests);

/**
 * @openapi
 * /api/concerts/{id}/upload-pdf:
 *   post:
 *     summary: Upload PDF hồ sơ nghệ sĩ cho AI bio (ADMIN only)
 *     tags: [Admin - Concert]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               pdf:
 *                 type: string
 *                 format: binary
 *     responses:
 *       202:
 *         description: PDF đã tải lên, đang xử lý
 */
router.post('/:id/upload-pdf', authenticateToken, authorize('ADMIN', 'ORGANIZER'), upload.single('pdf'), concertController.uploadPdf);

/**
 * @openapi
 * /api/concerts/{id}/import-guests:
 *   post:
 *     summary: Import danh sách khách mời từ CSV (ADMIN only)
 *     tags: [Admin - Concert]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               csv:
 *                 type: string
 *                 format: binary
 *     responses:
 *       202:
 *         description: CSV đã tải lên, đang xử lý
 */
router.post('/:id/import-guests', authenticateToken, authorize('ADMIN', 'ORGANIZER'), upload.single('csv'), concertController.importGuests);

/**
 * @openapi
 * /api/concerts/{id}/import-guests-json:
 *   post:
 *     summary: Import danh sách khách mời từ JSON (ADMIN only)
 *     tags: [Admin - Concert]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: array
 *             items:
 *               type: object
 *               properties:
 *                 guestName:
 *                   type: string
 *                 guestEmail:
 *                   type: string
 *                 guestPhone:
 *                   type: string
 *                 sponsorName:
 *                   type: string
 *                 zone:
 *                   type: string
 *     responses:
 *       200:
 *         description: Đã import thành công
 */
router.post('/:id/import-guests-json', authenticateToken, authorize('ADMIN', 'ORGANIZER'), concertController.importGuestsJson);

// Error handler for Multer errors
router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ error: `Upload error: ${err.message}` });
  } else if (err) {
    return res.status(400).json({ error: err.message });
  }
  next();
});

module.exports = router;
