import pool from "../config/db.js";
import { createHash } from "crypto";

export const createRequestHash = (data) => {
    return createHash("sha256")
        .update(JSON.stringify(data))
        .digest("hex");
};

export const startIdempotency = async (
    idempotencyKey,
    awb,
    action,
    requestData
) => {
    const requestHash = createRequestHash(requestData);

    const result = await pool.query(
        `INSERT INTO tms_idempotency
        (idempotency_key, awb, action, request_hash, status)
        VALUES ($1, $2, $3, $4, 'processing')
        ON CONFLICT (idempotency_key) DO NOTHING
        RETURNING *`,
        [idempotencyKey, awb, action, requestHash]
    );

    if (result.rowCount === 1) {
        return {
            isNew: true,
            record: result.rows[0]
        };
    }

    const existing = await pool.query(
        `SELECT * FROM tms_idempotency
        WHERE idempotency_key = $1`,
        [idempotencyKey]
    );

    const record = existing.rows[0];

    if (
        record.awb !== awb ||
        record.action !== action ||
        record.request_hash !== requestHash
    ) {
        throw new Error("IDEMPOTENCY_KEY_CONFLICT");
    }

    return {
        isNew: false,
        record
    };
};

export const completeIdempotency = async (key, response) => {
    await pool.query(
        `UPDATE tms_idempotency
        SET status = 'completed',
            response_json = $2::jsonb,
            updated_at = CURRENT_TIMESTAMP
        WHERE idempotency_key = $1`,
        [key, JSON.stringify(response)]
    );
};

export const failIdempotency = async (key) => {
    await pool.query(
        `UPDATE tms_idempotency
        SET status = 'failed',
            updated_at = CURRENT_TIMESTAMP
        WHERE idempotency_key = $1`,
        [key]
    );
};