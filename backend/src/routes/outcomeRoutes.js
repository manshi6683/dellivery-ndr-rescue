import express from "express";
import {
    saveOutcome,
    getOutcome
} from "../services/outcomeService.js";

const router = express.Router();

// Save conversation outcome
router.post("/", async (req, res) => {
    try {
        const {
            conversationId,
            awb,
            outcome,
            customerConfirmed,
            actionStatus
        } = req.body;

        if (!conversationId || !awb || !outcome) {
            return res.status(400).json({
                success: false,
                message: "Conversation ID, AWB and outcome are required"
            });
        }

        const result = await saveOutcome({
            conversationId,
            awb,
            outcome,
            customerConfirmed,
            actionStatus
        });

        res.status(201).json({
            success: true,
            outcome: result
        });

    } catch (error) {
        console.error("Save outcome error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to save conversation outcome"
        });
    }
});

// Get outcome by conversation ID
router.get("/:conversationId", async (req, res) => {
    try {
        const result = await getOutcome(req.params.conversationId);

        if (!result) {
            return res.status(404).json({
                success: false,
                message: "Outcome not found"
            });
        }

        res.json({
            success: true,
            outcome: result
        });

    } catch (error) {
        console.error("Fetch outcome error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to fetch outcome"
        });
    }
});

export default router;