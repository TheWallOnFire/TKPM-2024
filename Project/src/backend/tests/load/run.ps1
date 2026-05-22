# Tự động chạy k6 thông qua Docker và trỏ vào mạng của TicketBox Backend
Write-Host "🚀 Bắt đầu Load Testing bằng k6..." -ForegroundColor Cyan
Write-Host "💡 Đang tạo 1.000 Virtual Users tấn công vào API Đặt vé..." -ForegroundColor Yellow

# Lấy đường dẫn tuyệt đối của thư mục chứa script
$scriptPath = Split-Path -Parent $MyInvocation.MyCommand.Definition

# Chạy Docker với k6
docker run --rm `
  --network project_default `
  -i grafana/k6 run - < "$scriptPath\order.load.js"

Write-Host "✅ Đã hoàn tất Load Testing!" -ForegroundColor Green
