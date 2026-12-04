# PayPilot - BFSI Bill Management & Payment Platform

Full-stack BFSI bill management, scheduled auto-pay, smart reminders, and spend analytics platform built with **Spring Boot 3**, **PostgreSQL**, and **Angular 19**.

## Core Capabilities
- **Multi-Step BFSI Auth & KYC:** Registration, JWT Login, Image Captcha + 2FA OTP verification, Password Reset, and Bank/PAN KYC profile management.
- **Bill Lifecycle Management:** Add, edit, search, filter (category, status, date range, overdue sorting), snooze due dates, and auto-generate next-cycle bills for recurring billers.
- **Payments & Receipts:** Full and partial payments across UPI, Net Banking, Credit Card, and Debit Card with unique TXN references, printable PDF receipts, and CSV statement export.
- **Scheduled Auto-Pay:** Future-dated payment instructions with automated background execution, manual Run Due Now trigger, and modify/cancel controls.
- **Smart Reminders & Analytics:** Per-bill notification schedules (Email/SMS) and category-wise spend progress tracking.

## Local Setup
1. **Database (PostgreSQL):** Create database `paypilot_db`.
2. **Backend (Spring Boot 3):** `cd paypilot-backend && ./mvnw spring-boot:run`
3. **Frontend (Angular 19):** `cd paypilot-frontend && npm install && npm start`
