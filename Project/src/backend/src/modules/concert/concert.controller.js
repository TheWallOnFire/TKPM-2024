const { Concert } = require('../../models');
const { aiQueue, csvQueue } = require('../../config/queue');

// POST /api/concerts/:id/upload-pdf
exports.uploadPdf = async (req, res) => {
  const concertId = req.params.id;
  const file = req.file;

  if (!file) {
    return res.status(400).json({ error: 'Missing PDF file. Please upload using the field name "pdf".' });
  }

  try {
    const concert = await Concert.findByPk(concertId);
    if (!concert) {
      return res.status(404).json({ error: `Concert with ID ${concertId} not found` });
    }

    // Add job to BullMQ queue for AI processing
    const job = await aiQueue.add('process-pdf-bio', {
      filePath: file.path,
      concertId: concert.id
    });

    console.log(`[Concert Controller] Added PDF processing job ${job.id} for concert ${concert.id}`);

    return res.status(202).json({
      message: 'Hồ sơ nghệ sĩ (PDF) đã tải lên thành công. Đang tiến hành xử lý ngầm bằng AI...',
      jobId: job.id
    });
  } catch (err) {
    console.error('[Concert Controller] Error uploading PDF:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};

// POST /api/concerts/:id/import-guests
exports.importGuests = async (req, res) => {
  const concertId = req.params.id;
  const file = req.file;

  if (!file) {
    return res.status(400).json({ error: 'Missing CSV file. Please upload using the field name "csv".' });
  }

  try {
    const concert = await Concert.findByPk(concertId);
    if (!concert) {
      return res.status(404).json({ error: `Concert with ID ${concertId} not found` });
    }

    const batchId = `BATCH-${Date.now()}-${Math.random().toString(36).substr(2, 5).toUpperCase()}`;

    // Add job to BullMQ queue for CSV processing
    const job = await csvQueue.add('process-csv-guests', {
      filePath: file.path,
      concertId: concert.id,
      batchId
    });

    console.log(`[Concert Controller] Added CSV import job ${job.id} for concert ${concert.id}, batchId: ${batchId}`);

    return res.status(202).json({
      message: 'Danh sách khách mời (CSV) đã tải lên thành công. Đang tiến hành nhập dữ liệu vào database...',
      batchId,
      jobId: job.id
    });
  } catch (err) {
    console.error('[Concert Controller] Error importing guests:', err);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
};
