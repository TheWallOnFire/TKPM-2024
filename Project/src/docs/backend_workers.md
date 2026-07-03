# TicketBox Backend: Background Workers & AI Integration Flow

This document explains the asynchronous processing architecture using BullMQ for handling heavy tasks without blocking the main Express API thread.

## 1. Why Background Workers?
Certain tasks take too long to complete during a standard HTTP request/response cycle (e.g., parsing PDFs, calling external AI APIs, importing thousands of rows from a CSV, or sending mass emails). These tasks are offloaded to **BullMQ** (backed by Redis) to ensure the API remains fast and responsive.

## 2. Flow: AI Artist Biography Summarization
1. **Upload Trigger**: An organizer uploads a PDF containing an artist's portfolio/biography via the admin dashboard.
2. **Job Creation**: The API server receives the file, saves it to the `uploads/` folder (or cloud storage), and pushes a job named `extract-bio` into the `ai-tasks` queue in Redis. The API immediately returns a "Processing started" message to the frontend.
3. **Worker Pickup**: A separate Node.js process (`npm run worker`) constantly listens to the `ai-tasks` queue. It picks up the `extract-bio` job.
4. **Execution**:
   - The worker reads the PDF file.
   - It sends the text content to the **Google Gemini API** with a prompt to extract and summarize key biographical details.
   - It waits for Gemini's response.
5. **Database Update**: Once the summary is returned, the worker updates the `Artist` record in the PostgreSQL database with the new AI-generated biography.
6. **Notification**: The worker emits a Socket.IO event to the organizer's frontend, notifying them that the bio generation is complete and ready to review.

## 3. Flow: CSV Guest List Import
1. **File Upload**: Organizers upload a CSV containing hundreds of VIP guest emails and names for a concert.
2. **Queueing**: The API parses the basic file details and adds a `process-csv` job to the `import-tasks` queue.
3. **Batch Processing**: The worker picks up the job and streams the CSV file.
4. **Validation & Creation**: For each row, it checks if the user exists, creates guest tickets, and assigns them. 
5. **Progress Tracking**: BullMQ allows the worker to report progress (e.g., 50/500 rows processed), which can be polled by the frontend or pushed via WebSockets to show a progress bar.
6. **Completion**: Upon finishing the entire list, an email worker might be triggered to send out the QR codes to all newly imported guests.
