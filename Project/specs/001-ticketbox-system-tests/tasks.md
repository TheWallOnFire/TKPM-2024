---

description: "Task list template for feature implementation"
---

# Tasks: ticketbox-system-tests

**Input**: Design documents from `/specs/001-ticketbox-system-tests/`

**Prerequisites**: plan.md (required), spec.md (required for user stories), research.md, data-model.md, contracts/

**Tests**: This is a testing feature, so all tasks are about writing tests.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [x] T001 Create project structure for tests: `src/tests/concurrency`, `src/tests/load`, `src/tests/resilience`, `src/tests/integration`, `src/tests/utils`
- [x] T002 Install `jest`, `axios`, `k6`, `nock` as devDependencies in `src/backend/package.json`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [x] T003 Create test utilities (e.g., login, auth token generation, DB reset helpers) in `src/tests/utils/api_helper.js`

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - Xử lý tranh chấp vé (Priority: P1) 🎯 MVP

**Goal**: Đảm bảo hệ thống không bị bán vượt tồn kho (over-selling) khi có 500 yêu cầu đồng thời cho loại vé SVIP.

**Independent Test**: Chạy trực tiếp test script bằng Jest.

### Implementation for User Story 1

- [x] T004 [US1] Create concurrency test script using `Promise.all` in `src/tests/concurrency/ticket_contention.test.js`

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently

---

## Phase 4: User Story 2 - Chịu tải đột biến (Priority: P1)

**Goal**: Đảm bảo hệ thống chặn được các request vượt ngưỡng Rate Limit mà không làm sập tiến trình khi nhận 80.000 requests/5 phút.

**Independent Test**: Chạy k6 load test script độc lập.

### Implementation for User Story 2

- [x] T005 [P] [US2] Create burst load test script using K6 in `src/tests/load/burst_load.js`

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently

---

## Phase 5: User Story 4 - Soát vé offline và đồng bộ (Priority: P1)

**Goal**: Đảm bảo cơ chế soát vé lưu cục bộ và đồng bộ an toàn (không crash DB khi xung đột).

**Independent Test**: Chạy test script bằng Jest kết hợp ngắt kết nối giả lập.

### Implementation for User Story 4

- [x] T006 [P] [US4] Create offline checkin integration test script in `src/tests/integration/offline_checkin.test.js`

**Checkpoint**: All user stories should now be independently functional

---

## Phase 6: User Story 6 - Kiểm soát giới hạn mua vé dưới tải cao (Priority: P1)

**Goal**: Ngăn chặn đầu cơ mua gom vé thông qua nhiều requests đồng thời.

**Independent Test**: Chạy test concurrency script bằng Jest.

### Implementation for User Story 6

- [x] T007 [P] [US6] Create user limit concurrency test script in `src/tests/concurrency/user_limit.test.js`

---

## Phase 7: User Story 3 - Chịu lỗi thanh toán không ổn định (Priority: P2)

**Goal**: Kiểm tra Circuit Breaker và Idempotency Key khi cổng thanh toán bị timeout.

**Independent Test**: Chạy test bằng Jest.

### Implementation for User Story 3

- [x] T008 [P] [US3] Create payment resilience test script using `nock` in `src/tests/resilience/payment_timeout.test.js`

---

## Phase 8: User Story 5 - Tích hợp CSV khách mời an toàn (Priority: P2)

**Goal**: Đảm bảo tiến trình Background Worker không bị lỗi gián đoạn do file CSV sai định dạng.

**Independent Test**: Chạy integration test import CSV lỗi bằng Jest.

### Implementation for User Story 5

- [x] T009 [P] [US5] Create CSV import integration test with malformed data in `src/tests/integration/csv_import.test.js`

---

## Phase 9: User Story 7 - Cập nhật thông tin nhanh chóng sau giao dịch (Priority: P2)

**Goal**: Kiểm tra độ trễ cập nhật Redis cache sau khi có giao dịch mua vé hoàn tất.

**Independent Test**: Chạy K6 script.

### Implementation for User Story 7

- [x] T010 [P] [US7] Create K6 script for testing cache update latency in `src/tests/load/cache_update.js`

---

## Phase N: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [x] T011 Update `src/docker-compose.yml` (hoặc test profile) để dễ dàng chạy toàn bộ test suite.
- [x] T012 Run `specs/001-ticketbox-system-tests/quickstart.md` validation.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories (Phase 3+)**: All depend on Foundational phase completion
  - User stories can then proceed in parallel
- **Polish (Final Phase)**: Depends on all desired user stories being complete

### User Story Dependencies

Tất cả các User Stories (US1 đến US7) trong bộ test hệ thống này đều có thể được cài đặt song song và chạy độc lập do mỗi file test tác động vào một mục tiêu riêng biệt của hệ thống hoặc K6 script riêng rẽ.

### Parallel Opportunities

- Tất cả các script test của các User Stories khác nhau (T005 đến T010) đều được đánh dấu [P], tức là có thể được implement song song.
