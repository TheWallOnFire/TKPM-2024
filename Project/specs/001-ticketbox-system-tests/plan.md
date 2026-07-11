# Implementation Plan: ticketbox-system-tests

**Branch**: `[001-ticketbox-system-tests]` | **Date**: 2026-07-11 | **Spec**: [spec.md](file:///c:/Users/HP/TKPM-2024/Project/specs/001-ticketbox-system-tests/spec.md)

**Input**: Feature specification from `/specs/001-ticketbox-system-tests/spec.md`

## Summary

Viết bộ test hệ thống cho TicketBox để kiểm chứng 7 vấn đề kỹ thuật cốt lõi (tranh chấp vé, tải đột biến, thanh toán lỗi, soát vé offline, import CSV lỗi, giới hạn mua vé dưới tải cao, cache trang concert). Sử dụng các công cụ test đặc thù như K6/Artillery cho load test, Promise.all/worker_threads cho concurrency test, và mock/stub cho fault injection.

## Technical Context

**Language/Version**: Node.js 18+

**Primary Dependencies**: 
- Load testing: `k6` hoặc `artillery`
- Concurrency/Integration testing: `jest` hoặc `mocha`/`chai` kết hợp với `axios`/`supertest`
- Thư viện khác: `worker_threads`, thư viện mock mạng (ví dụ `nock`)

**Storage**: PostgreSQL 16 (Sequelize/Prisma), Redis 7

**Testing**: Kịch bản test tự động gọi trực tiếp vào API thật (E2E/System test level)

**Target Platform**: Local docker-compose environment (`src/docker-compose.yml`)

**Project Type**: Hệ thống bán vé (Backend API + Queue + PWA)

**Performance Goals**: 
- Xử lý 80.000 req/5 min
- Không bán vượt 200 vé SVIP khi 500 CCU tranh nhau
- Cache cập nhật < 5s

**Constraints**:
- Chạy trên môi trường có đầy đủ DB và Redis.
- Phải dùng công cụ phù hợp với từng loại vấn đề (K6/Artillery cho load, JS cho concurrency).
- Mock/stub cổng thanh toán.

**Scale/Scope**: 7 kịch bản kiểm thử bao quát toàn bộ flow mua vé, thanh toán, soát vé, import.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*
- Kiến trúc Modular Monolith: Bộ test là black-box hoặc integration, không thay đổi kiến trúc.
- Quy tắc thiết kế: Tôn trọng thiết kế (không bypass Redis, không bypass Lua script, test E2E thực tế).

## Project Structure

### Documentation (this feature)

```text
specs/001-ticketbox-system-tests/
├── plan.md              
├── research.md          
├── data-model.md        
├── quickstart.md        
└── contracts/           
```

### Source Code (repository root)

```text
src/
└── tests/
    ├── concurrency/
    │   ├── ticket_contention.test.js
    │   └── user_limit.test.js
    ├── load/
    │   ├── burst_load.js (k6/artillery script)
    │   └── cache_update.js
    ├── resilience/
    │   └── payment_timeout.test.js
    └── integration/
        ├── offline_checkin.test.js
        └── csv_import.test.js
```

**Structure Decision**: Tất cả kịch bản kiểm thử hệ thống sẽ được đặt trong thư mục `src/tests/` và được phân nhóm theo tính chất (concurrency, load, resilience, integration) theo đúng yêu cầu của người dùng.
