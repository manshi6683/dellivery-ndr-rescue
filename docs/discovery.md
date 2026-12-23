# Dellivery NDR Rescue - Discovery

## 1. Business Problem

Dellivery faces high Non-Delivery Report (NDR) rates. Approximately 18% of COD shipments fail on the first attempt. The existing 40-person NDR desk reaches around 35% of customers, often after shipments are marked for return.

The pilot aims to contact every NDR customer within 30 minutes through multilingual chat, resolve delivery issues and update outcomes in the TMS.

## 2. Data Discovery

The supplied dataset contains:
- 2,000 NDR events.
- 300 sample conversations.
- Four languages: English, Hindi, Hinglish and Tamil.

### NDR Reason Distribution

| Reason | Records |
|---|---:|
| Customer not reachable | 757 |
| Address issue | 462 |
| Future delivery requested | 270 |
| Customer refused | 266 |
| COD not ready | 245 |
| Total | 2,000 |

### Conversation Language Distribution

| Language | Records |
|---|---:|
| English | 94 |
| Hinglish | 88 |
| Hindi | 69 |
| Tamil | 49 |
| Total | 300 |

### Expected Outcomes

| Action | Records |
|---|---:|
| Reattempt | 97 |
| Address update | 55 |
| Prepaid | 31 |
| RTO | 26 |
| No reply | 21 |
| Close politely | 20 |
| Redirect | 18 |
| No promise | 17 |
| Opt out | 15 |

## 3. Proposed Solution

Build a multilingual AI-powered NDR rescue agent with:
- English, Hindi, Hinglish and Tamil support.
- Intent detection and structured information extraction.
- Reattempt scheduling with date and slot validation.
- Address correction with pincode verification.
- COD-to-prepaid conversion.
- RTO handling for confirmed refusal.
- One reminder followed by operations handover.
- STOP keyword handling.
- Human takeover through an operations dashboard.

## 4. TMS Integration

The existing working sandbox URL is `https://d2fx6o52qv8n2b.cloudfront.net`.

The pilot-pack README lists `https://d1koyi9gmfyw6w.cloudfront.net`, which did not resolve through the tested DNS servers. The discrepancy requires confirmation.

Integration requirements:
- Bearer-token authentication.
- Paginated NDR polling, 50 records per page.
- Polling alongside webhooks because webhook events may be dropped.
- Maximum 30 requests per minute.
- Retry transient failures and respect Retry-After for HTTP 429.
- Use Idempotency-Key for every write.
- Verify uncertain write outcomes before retrying.

## 5. Business Rules and Safety

- Reattempt dates: today to three days ahead.
- Sundays are not allowed.
- Allowed slots: morning, afternoon and evening.
- Verify pincode serviceability before address updates.
- Never send customer phone numbers or addresses to third-party AI logs.
- Never promise refunds, discounts or free delivery.
- STOP customers must not receive further messages.
- Handle abusive customers politely.
- Escalate unresolved cases to human operations.

## 6. Success Metrics

Four-week pilot targets:
- Reduce RTO rate from 31% to below 24%.
- Achieve reattempt success above 70%.
- Keep median resolution time below two hours.
- Track rescued shipments and cost per rescued shipment, targeting below INR 10.

## 7. Proposed Architecture

React + Vite frontend -> Node.js + Express backend -> PostgreSQL database.

The backend integrates with the TMS sandbox and a multilingual AI model through a privacy-conscious conversation agent. An operations console provides conversation monitoring, filters and human takeover.

Evaluation endpoints will be enabled through an environment configuration flag and tested against all 300 supplied sample conversations.