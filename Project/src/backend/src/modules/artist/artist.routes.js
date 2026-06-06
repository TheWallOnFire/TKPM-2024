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
const upload = multer({ storage, fileFilter: (req, file, cb) => {
  if (file.mimetype === 'application/pdf') cb(null, true);
  else cb(new Error('Only PDF files are allowed!'), false);
}});

// Artist routes
router.get('/', artistController.listArtists);
router.post('/', authenticateToken, authorize('ADMIN', 'ORGANIZER'), artistController.createArtist);
router.put('/:id', authenticateToken, authorize('ADMIN', 'ORGANIZER'), artistController.updateArtist);
router.get('/:id', artistController.getArtist);
router.post('/:id/upload-pdf', authenticateToken, authorize('ADMIN', 'ORGANIZER'), upload.single('pdf'), artistController.uploadPdf);

module.exports = router;
