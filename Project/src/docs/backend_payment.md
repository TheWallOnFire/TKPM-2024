# TicketBox Backend: Order & Payment Flow

This document outlines the complete lifecycle of a ticket booking and payment request within the TicketBox backend.

## 1. Initial Request (Cart & Checkout)
1. **Audience Action**: The user selects tickets on the frontend and clicks "Checkout".
2. **Request Reception**: The Express router (`POST /api/orders`) receives the payload containing `concertId`, `ticketTypes`, quantities, and an `idempotencyKey`.
3. **Validation**: The `OrderController` validates the payload structure using DTOs to ensure all required fields are present.

## 2. Concurrency & Inventory Control (Redis)
1. **Per-User Limits**: The `OrderService` first checks Redis to ensure the user has not exceeded the maximum number of tickets allowed per account for this specific concert.
2. **Atomic Deduction**: To prevent overselling (race conditions) during high traffic, the backend executes a **Redis Lua Script**.
   - The script atomically checks if there are enough tickets available for the requested type.
   - If available, it decrements the available count in Redis.
   - If not enough tickets exist, it rolls back and returns an "Out of Stock" error immediately.

## 3. Database Record Creation (PostgreSQL)
1. **Draft Order**: Once Redis confirms the inventory, a transaction starts in PostgreSQL (via Prisma).
2. **Order & Tickets**: A new `Order` record is created with a `PENDING` status. Individual `Ticket` records are also generated and linked to this order.
3. **Idempotency Check**: The `idempotencyKey` is saved. If the user accidentally submits the form twice, the system recognizes the duplicate key and returns the existing draft order without double-charging or deducting extra tickets.

## 4. Payment Processing
1. **Mock Gateway**: The backend sends a request to the configured mock payment gateway service.
2. **Circuit Breaker**: The payment service call is wrapped in a Circuit Breaker pattern.
   - If the payment gateway fails or times out repeatedly, the circuit trips to `OPEN`, failing fast and preventing system overload.
3. **Result Handling**:
   - **Success**: If the gateway returns success, the order status changes to `COMPLETED` and ticket statuses become `VALID`.
   - **Failure**: If payment fails, the order status becomes `FAILED` or `CANCELLED`, and the reserved tickets in Redis are incremented back (restored).

## 5. Post-Payment Actions
1. **Notifications**: The system emits a WebSocket event or triggers a background job to send an email confirmation with the QR codes.
2. **Response**: The frontend receives the final `COMPLETED` order details and redirects the user to the "My Tickets" page.
