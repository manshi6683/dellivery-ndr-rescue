
# Dellivery NDR Rescue – Architecture

## 1. System Overview

Dellivery NDR Rescue is an AI-powered delivery recovery system. It connects customers, AI agents, human agents and the Transport Management System (TMS).

## 2. Architecture Diagram

```mermaid
flowchart TD
    A[Customer] --> B[React Frontend / Evaluation API]
    B --> C[Express Backend]
    C --> D[Conversation Routes]
    D --> E[Gemini AI Agent]
    D --> F[PostgreSQL Database]
    D --> G[TMS Integration]
    G --> H[Dellivery TMS API]
    C --> I[Reminder Worker]
    I --> F
    C --> J[Operations Dashboard]
    J --> F
    J --> K[Human Agent Takeover]
```

## 3. Technology Layers

### Frontend
React and Vite provide the operations dashboard, conversation interface, shipment timeline, search and status filters.

### Backend
Express.js manages API requests, customer conversations, business rules, validation and TMS communication.

### AI Agent
Gemini processes customer messages, identifies delivery-related intent and generates multilingual responses.

### Database
PostgreSQL stores shipments, NDR events, conversations, messages, outcomes and idempotency records.

### TMS Integration
The TMS API provides shipment information, pincode validation, reattempt scheduling, address updates, payment-mode changes and opt-out operations.

## 4. Conversation Workflow

1. A customer conversation is created for an AWB.
2. The system sends a greeting.
3. Customer messages are processed by the AI agent.
4. Intent is detected.
5. Required information is collected.
6. Customer confirmation is requested.
7. The action is validated and submitted to TMS.
8. The result is stored in PostgreSQL.
9. The customer receives a confirmation.

## 5. Supported Outcomes

- Reattempt scheduling
- Address correction
- Prepaid conversion
- Return to origin
- Customer opt-out
- Human agent handoff
- Polite closure

## 6. Reliability

- TMS request retry with exponential backoff.
- Rate-limit protection.
- Idempotency keys for write operations.
- Pincode serviceability validation.
- Database-backed conversation history.
- Human takeover support.

## 7. Reminder Workflow

- Conversations without customer responses are checked.
- One reminder is sent after 30 minutes.
- If the customer does not respond within 24 hours after the reminder, the conversation is transferred to human control.
- Customers who reply after the reminder are not automatically transferred by the unanswered-reminder worker.

## 8. Safety and Privacy

- PII masking before AI processing.
- STOP-based customer opt-out.
- No false refund or discount promises.
- Explicit customer confirmation before delivery actions.
- Human agents can take control whenever required.
