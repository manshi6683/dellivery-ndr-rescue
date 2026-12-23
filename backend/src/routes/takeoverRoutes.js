
import express from "express";
import pool from "../config/db.js";

const router = express.Router();

// Human agent takes control
router.patch("/:id/takeover", async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            `UPDATE conversations
             SET human_takeover = TRUE
             WHERE id = $1
             AND status = 'active'
             RETURNING id, status, human_takeover`,
            [id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Active conversation not found"
            });
        }

        res.json({
            success: true,
            message: "Human agent has taken over the conversation",
            conversation: result.rows[0]
        });

    } catch (error) {
        console.error("Takeover error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to take over conversation"
        });
    }
});

// Release conversation back to AI
router.patch("/:id/release", async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query(
            `UPDATE conversations
             SET human_takeover = FALSE
             WHERE id = $1
             AND status = 'active'
             RETURNING id, status, human_takeover`,
            [id]
        );

        if (result.rowCount === 0) {
            return res.status(404).json({
                success: false,
                message: "Active conversation not found"
            });
        }

        res.json({
            success: true,
            message: "Conversation returned to AI",
            conversation: result.rows[0]
        });

    } catch (error) {
        console.error("Release error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to release conversation"
        });
    }
});

export default router;
