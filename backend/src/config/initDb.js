
import pool from "./db.js";

const schema = `
CREATE TABLE IF NOT EXISTS shipments (
  id SERIAL PRIMARY KEY,
  awb VARCHAR(50) UNIQUE NOT NULL,
  customer_name VARCHAR(100),
  phone VARCHAR(20),
  address TEXT,
  pincode VARCHAR(10),
  status VARCHAR(50) DEFAULT 'NDR',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS ndr_events (
  id SERIAL PRIMARY KEY,
  shipment_id INTEGER REFERENCES shipments(id),
  reason TEXT,
  attempt_number INTEGER DEFAULT 1,
  event_status VARCHAR(50) DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS conversations (
  id SERIAL PRIMARY KEY,
  shipment_id INTEGER REFERENCES shipments(id),
  status VARCHAR(50) DEFAULT 'active',
  language VARCHAR(20) DEFAULT 'English',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE conversations
  ADD COLUMN IF NOT EXISTS reattempt_date DATE,
  ADD COLUMN IF NOT EXISTS reattempt_slot VARCHAR(30),
  ADD COLUMN IF NOT EXISTS reattempt_confirmed BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS address_line1 TEXT,
  ADD COLUMN IF NOT EXISTS address_landmark TEXT,
  ADD COLUMN IF NOT EXISTS address_city TEXT,
  ADD COLUMN IF NOT EXISTS address_pincode VARCHAR(10),
  ADD COLUMN IF NOT EXISTS address_confirmed BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS prepaid_pending BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS human_takeover BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS reminder_sent BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS reminder_due_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS reminder_completed_at TIMESTAMP;

CREATE TABLE IF NOT EXISTS messages (
  id SERIAL PRIMARY KEY,
  conversation_id INTEGER REFERENCES conversations(id),
  sender VARCHAR(20) NOT NULL,
  message_text TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS tms_idempotency (
  id SERIAL PRIMARY KEY,
  idempotency_key VARCHAR(255) UNIQUE NOT NULL,
  awb VARCHAR(50) NOT NULL,
  action VARCHAR(100) NOT NULL,
  request_hash VARCHAR(64) NOT NULL,
  status VARCHAR(30) DEFAULT 'processing',
  response_json JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS conversation_outcomes (
  id SERIAL PRIMARY KEY,
  conversation_id INTEGER UNIQUE REFERENCES conversations(id),
  awb VARCHAR(50) NOT NULL,
  outcome VARCHAR(100) NOT NULL,
  customer_confirmed BOOLEAN DEFAULT FALSE,
  action_status VARCHAR(50) DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
`;

export default async function initDb() {
  await pool.query(schema);
  console.log("Production database schema initialized.");
}
