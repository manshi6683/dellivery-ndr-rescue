
# Dellivery NDR Rescue

AI-powered Non-Delivery Report (NDR) rescue platform that helps delivery teams recover failed deliveries through automated multilingual customer conversations.

## Problem

Failed delivery attempts increase Return-to-Origin (RTO) costs and create additional workload for delivery teams.

Dellivery NDR Rescue automates customer communication and helps resolve delivery failures.

## Key Features

- AI-powered customer conversations using Gemini.
- English, Hindi, Hinglish and Tamil support.
- Delivery reattempt scheduling.
- Address correction with pincode serviceability validation.
- COD to prepaid payment-mode conversion.
- Customer opt-out using STOP.
- Idempotent TMS write operations.
- Human agent takeover and AI release.
- Automatic one-time reminder for unanswered conversations.
- Human handoff after 24 hours without a reply.
- Shipment timeline and operations dashboard.
- Search and status filters.
- PII masking before AI processing.

## Tech Stack
## Live Deployment

- Frontend: https://dellivery-ndr-rescue-2l1jq0lhb-manshicbse2004-9059.vercel.app/
- Backend: https://dellivery-ndr-backend-avbg.onrender.com
- Health Check: https://dellivery-ndr-backend-avbg.onrender.com/health

### Frontend
- React
- Vite
- CSS

### Backend
- Node.js
- Express.js
- Google Gemini API
- Axios

### Database
- PostgreSQL

### Integrations
- Dellivery TMS API

## Project Structure

```text
dellivery-ndr-rescue/
├── backend/
│   └── src/
│       ├── agents/
│       ├── config/
│       ├── routes/
│       ├── services/
│       └── utils/
├── docs/
│   └── discovery.md
├── frontend/
├── tests/
└── README.md
```

## Setup

### 1. Clone repository

```bash
git clone https://github.com/manshi6683/dellivery-ndr-rescue.git
cd dellivery-ndr-rescue
```

### 2. Backend setup

```bash
cd backend
npm install
```

Create a `.env` file using `.env.example`.

Configure database credentials, Gemini API key and TMS API key.

### 3. Database

Create a PostgreSQL database named:

```text
dellivery_ndr_rescue
```

Run the database schema SQL files provided in the project.

### 4. Start backend

```bash
npm run dev
```

Backend runs on:

```text
http://localhost:5000
```

### 5. Frontend setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend runs on the Vite development URL.

## Important API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/shipments` | List shipments |
| GET | `/api/conversations` | List conversations |
| POST | `/api/conversations` | Create conversation |
| POST | `/api/conversations/:id/messages` | Send message |
| GET | `/api/tms/shipments/:awb` | Shipment timeline |
| POST | `/api/eval/conversations` | Start evaluation conversation |
| POST | `/api/eval/conversations/:id/messages` | Evaluation message |

## Safety

- Customer opt-out is respected.
- No promotional discounts or refund promises.
- PII is masked before sending customer messages to the AI.
- Delivery actions require customer confirmation.
- TMS write operations use idempotency keys.
- Human agents can take control of conversations.

## Documentation

See `docs/discovery.md` for business discovery, dataset insights and TMS integration details.

## License

Developed as an AI Delivery project.
