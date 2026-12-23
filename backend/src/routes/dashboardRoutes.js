
import express from "express";
import pool from "../config/db.js";

const router = express.Router();

// Get operations dashboard metrics
router.get("/metrics", async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT
                (SELECT COUNT(*) FROM shipments
                 WHERE status = 'NDR') AS total_ndr,

                (SELECT COUNT(*) FROM conversations
                 WHERE status = 'active') AS active_conversations,

                (SELECT COUNT(*) FROM conversations
                 WHERE status = 'resolved') AS resolved_conversations,

                (SELECT COUNT(*) FROM conversation_outcomes
                 WHERE outcome IN (
                    'reattempt',
                    'address_update',
                    'prepaid'
                 )
                 AND action_status = 'completed'
                ) AS rescued_shipments,

                (SELECT COUNT(*) FROM conversation_outcomes
                 WHERE action_status = 'completed'
                ) AS completed_actions
        `);

        res.json({
            success: true,
            metrics: result.rows[0]
        });

    } catch (error) {
        console.error("Dashboard metrics error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to fetch dashboard metrics"
        });
    }
});

export default router;
