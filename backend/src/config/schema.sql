
-- Shipments table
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

-- NDR events table
CREATE TABLE IF NOT EXISTS ndr_events (
    id SERIAL PRIMARY KEY,
    shipment_id INTEGER REFERENCES shipments(id),
    reason TEXT,
    attempt_number INTEGER DEFAULT 1,
    event_status VARCHAR(50) DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Conversation table
CREATE TABLE IF NOT EXISTS conversations (
    id SERIAL PRIMARY KEY,
    shipment_id INTEGER REFERENCES shipments(id),
    status VARCHAR(50) DEFAULT 'active',
    language VARCHAR(20) DEFAULT 'English',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Conversation messages table
CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    conversation_id INTEGER REFERENCES conversations(id),
    sender VARCHAR(20) NOT NULL,
    message_text TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
