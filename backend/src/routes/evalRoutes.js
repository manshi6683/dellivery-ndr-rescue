import express from "express";
import pool from "../config/db.js";
import tmsRequest from "../config/tmsRequest.js";
import { saveEvalSession } from "../services/evalSessionStore.js";
import conversationRoutes from "./conversationRoutes.js";

const router = express.Router();

router.post("/conversations", async (req, res) => {
    try {
        if (process.env.ENABLE_EVAL_API !== "true") {
            return res.status(404).json({ message: "Not found" });
        }

        const { awb, tms_api_key } = req.body;

        if (!awb || !tms_api_key) {
            return res.status(400).json({
                message: "AWB and TMS API key are required"
            });
        }

        const tmsResponse = await tmsRequest(
            "GET",
            `/v1/shipments/${encodeURIComponent(awb)}`,
            null,
            {},
            tms_api_key
        );

        const shipment = tmsResponse.data;

        if (shipment.opted_out === true) {
            return res.status(403).json({
                message: "Customer has opted out"
            });
        }

        const savedShipment = await pool.query(
            `INSERT INTO shipments (awb, customer_name, status)
       VALUES ($1, $2, $3)
       ON CONFLICT (awb)
       DO UPDATE SET status = EXCLUDED.status
       RETURNING id`,
            [awb, shipment.customer_name || "Customer", shipment.status || "NDR"]
        );

        const conversation = await pool.query(
            `INSERT INTO conversations (shipment_id, language)
       VALUES ($1, 'English')
       RETURNING id`,
            [savedShipment.rows[0].id]
        );

        const conversationId = conversation.rows[0].id;

        const greeting =
            "Hello! I'm Dellivery's delivery support assistant. I can help you arrange another delivery attempt. Would you prefer a different delivery date or time slot?";

        await pool.query(
            `INSERT INTO messages (conversation_id, sender, message_text)
       VALUES ($1, 'assistant', $2)`,
            [conversationId, greeting]
        );

        saveEvalSession(conversationId, tms_api_key);

        return res.status(201).json({
            conversation_id: conversationId,
            messages: [{ text: greeting }]
        });

    } catch (error) {
        console.error("Evaluation conversation error:", error.message);

        return res.status(500).json({
            message: "Unable to start evaluation conversation"
        });
    }
});

router.use(
    "/conversations/:id/messages",
    (req, res, next) => {
        const { text } = req.body;

        if (typeof text !== "string" || !text.trim()) {
            return res.status(400).json({
                messages: [{ text: "Message text is required." }]
            });
        }

        req.body = {
            sender: "customer",
            message_text: text.trim()
        };

        const originalJson = res.json.bind(res);

        res.json = (body) => {
            if (body.ai_reply) {
                return originalJson({
                    messages: [{ text: body.ai_reply }]
                });
            }

            return originalJson({
                messages: [{
                    text: body.message || body.message_text || "Message processed."
                }]
            });
        };

        next();
    }
);

router.use("/conversations", conversationRoutes);
export default router;