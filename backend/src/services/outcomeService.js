import pool from "../config/db.js";

// Save or update conversation outcome
export const saveOutcome = async ({
    conversationId,
    awb,
    outcome,
    customerConfirmed = false,
    actionStatus = "pending"
}) => {
    const result = await pool.query(
        `INSERT INTO conversation_outcomes
        (
            conversation_id,
            awb,
            outcome,
            customer_confirmed,
            action_status
        )
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (conversation_id)
        DO UPDATE SET
            outcome = EXCLUDED.outcome,
            customer_confirmed = EXCLUDED.customer_confirmed,
            action_status = EXCLUDED.action_status,
            updated_at = CURRENT_TIMESTAMP
        RETURNING *`,
        [
            conversationId,
            awb,
            outcome,
            customerConfirmed,
            actionStatus
        ]
    );

    return result.rows[0];
};

// Fetch outcome by conversation ID
export const getOutcome = async (conversationId) => {
    const result = await pool.query(
        `SELECT *
         FROM conversation_outcomes
         WHERE conversation_id = $1`,
        [conversationId]
    );

    return result.rows[0] || null;
};