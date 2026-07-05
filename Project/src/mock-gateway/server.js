const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 4000;
const BACKEND_URL = process.env.BACKEND_URL || 'http://backend:5000/api';

app.use(cors());
app.use(express.json());

const webhookLogs = [];

// Endpoint to view webhook history
app.get('/logs', (req, res) => {
  const logRows = webhookLogs.slice().reverse().map(log => `
    <tr>
      <td>${new Date(log.timestamp).toLocaleString('vi-VN')}</td>
      <td>${log.orderId}</td>
      <td><span class="badge ${log.responseCode === 200 ? 'success' : 'error'}">${log.responseCode}</span></td>
      <td><pre>${JSON.stringify(log.payload, null, 2)}</pre></td>
      <td>${log.responseBody || '-'}</td>
    </tr>
  `).join('');

  res.send(`
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="UTF-8">
      <title>Lịch Sử Webhook - Mock Gateway</title>
      <style>
        body { font-family: sans-serif; background: #f4f7f6; margin: 0; padding: 20px; }
        .container { max-width: 1000px; margin: auto; background: white; padding: 20px; border-radius: 8px; box-shadow: 0 4px 6px rgba(0,0,0,0.1); }
        h1 { color: #333; margin-top: 0; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { padding: 12px; text-align: left; border-bottom: 1px solid #ddd; vertical-align: top; }
        th { background: #f8f9fa; font-weight: 600; }
        pre { background: #f1f3f5; padding: 10px; border-radius: 4px; font-size: 12px; margin: 0; overflow-x: auto; max-width: 300px; }
        .badge { padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; color: white; }
        .badge.success { background: #28a745; }
        .badge.error { background: #dc3545; }
        .actions { margin-bottom: 20px; }
        .btn { padding: 8px 16px; background: #007bff; color: white; text-decoration: none; border-radius: 4px; font-size: 14px; }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>Lịch Sử Gửi Webhook</h1>
        <div class="actions">
          <a href="#" onclick="location.reload()" class="btn">Làm mới</a>
        </div>
        <table>
          <thead>
            <tr>
              <th>Thời gian</th>
              <th>Mã Đơn Hàng</th>
              <th>HTTP Code</th>
              <th>Payload Đã Gửi</th>
              <th>Phản Hồi Từ Backend</th>
            </tr>
          </thead>
          <tbody>
            ${logRows || '<tr><td colspan="5" style="text-align:center">Chưa có lịch sử webhook</td></tr>'}
          </tbody>
        </table>
      </div>
    </body>
    </html>
  `);
});

// UI for the mock gateway
app.get('/pay', (req, res) => {
  const { orderId, amount, returnUrl, signature } = req.query;

  if (!orderId || !amount) {
    return res.status(400).send('<h1>Lỗi: Yêu cầu không hợp lệ</h1><p>Thiếu orderId hoặc amount.</p>');
  }

  // A very basic HTML UI that simulates a payment portal
  res.send(`
    <!DOCTYPE html>
    <html lang="vi">
    <head>
      <meta charset="UTF-8">
      <title>Cổng Thanh Toán Giả Lập</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background: #f0f2f5; display: flex; justify-content: center; align-items: center; height: 100vh; margin: 0; }
        .card { background: white; padding: 30px; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); width: 100%; max-width: 400px; text-align: center; }
        h1 { color: #333; font-size: 24px; margin-bottom: 20px; }
        .info { background: #f8f9fa; padding: 15px; border-radius: 8px; text-align: left; margin-bottom: 25px; border: 1px solid #e9ecef; }
        .info p { margin: 8px 0; color: #555; }
        .info strong { color: #222; }
        .btn { background: #007bff; color: white; border: none; padding: 12px 20px; font-size: 16px; border-radius: 6px; cursor: pointer; width: 100%; font-weight: bold; transition: background 0.3s; }
        .btn:hover { background: #0056b3; }
        .btn:disabled { background: #ccc; cursor: not-allowed; }
        .footer { margin-top: 15px; font-size: 12px; color: #888; }
        .loader { display: none; margin-top: 15px; color: #007bff; font-weight: bold; }
      </style>
    </head>
    <body>
      <div class="card">
        <h1>Thanh Toán Giả Lập</h1>
        <div class="info">
          <p>Mã đơn hàng: <strong>${orderId}</strong></p>
          <p>Số tiền: <strong>${new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount)}</strong></p>
        </div>
        <button id="payBtn" class="btn" onclick="processPayment()">Xác nhận thanh toán (Mock)</button>
        <div id="loader" class="loader">Đang xử lý webhook...</div>
        <p class="footer">Đây là môi trường kiểm thử.</p>
      </div>

      <script>
        async function processPayment() {
          const btn = document.getElementById('payBtn');
          const loader = document.getElementById('loader');
          btn.disabled = true;
          loader.style.display = 'block';

          try {
            // First, trigger the webhook to the backend
            const response = await fetch('/api/webhook', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId: '${orderId}',
                amount: '${amount}',
                returnUrl: '${returnUrl}',
                signature: '${signature}',
                status: 'PAID',
                paymentMethod: 'MOCK',
                paymentRef: 'mock_txn_' + Date.now()
              })
            });

            if (response.ok) {
              // Redirect back to frontend
              window.top.location.href = '${returnUrl}';
            } else {
              const err = await response.json();
              alert('Lỗi Webhook: ' + (err.error || response.statusText));
              btn.disabled = false;
              loader.style.display = 'none';
            }
          } catch (e) {
            alert('Lỗi kết nối Webhook: ' + e.message);
            btn.disabled = false;
            loader.style.display = 'none';
          }
        }
      </script>
    </body>
    </html>
  `);
});

// Proxy the webhook request from frontend JS to the actual backend
app.post('/api/webhook', async (req, res) => {
  const logEntry = {
    timestamp: Date.now(),
    orderId: req.body.orderId,
    payload: req.body,
    responseCode: null,
    responseBody: null
  };

  try {
    const response = await fetch(`${BACKEND_URL}/payments/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body)
    });

    logEntry.responseCode = response.status;
    const respText = await response.text();
    logEntry.responseBody = respText;

    webhookLogs.push(logEntry);
    // Keep only last 50 logs to prevent memory leak
    if (webhookLogs.length > 50) webhookLogs.shift();

    if (response.ok) {
      res.json({ success: true, backendResponse: respText });
    } else {
      res.status(response.status).json({ error: 'Backend webhook failed', backendResponse: respText });
    }
  } catch (error) {
    console.error('Webhook proxy error:', error);
    logEntry.responseCode = 500;
    logEntry.responseBody = error.message;
    webhookLogs.push(logEntry);

    res.status(500).json({ error: 'Failed to reach backend', details: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Mock Gateway is running on port ${PORT}`);
  console.log(`Webhook logs available at http://localhost:${PORT}/logs`);
});
