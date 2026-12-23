import { validateReattempt } from "../utils/reattemptValidation.js";
import express from "express";
import tmsRequest from "../config/tmsRequest.js";

import {
    startIdempotency,
    completeIdempotency
} from "../services/idempotencyService.js";

const router = express.Router();


// Schedule delivery reattempt
router.post("/:awb/reattempt", async (req, res) => {
    const awb = req.params.awb;
    const { date, slot, note } = req.body;
    const idempotencyKey = req.get("Idempotency-Key");

    try {
        const validation = validateReattempt(date, slot);

        if (!validation.valid) {
            return res.status(400).json({
                success: false,
                message: validation.message
            });
        }

        if (!idempotencyKey) {
            return res.status(400).json({
                success: false,
                message: "Idempotency-Key header is required"
            });
        }

        const operation = await startIdempotency(
            idempotencyKey,
            awb,
            "reattempt",
            { date, slot, note }
        );

        if (!operation.isNew) {
            if (operation.record.status === "completed") {
                return res.json(operation.record.response_json);
            }

            return res.status(409).json({
                success: false,
                message: "Duplicate or pending operation. Verify existing TMS status before retrying."
            });
        }

        const response = await tmsRequest(
            "POST",
            `/v1/shipments/${encodeURIComponent(awb)}/reattempt`,
            { date, slot, note },
            {
                headers: {
                    "Idempotency-Key": idempotencyKey
                }
            }
        );

        const result = {
            success: true,
            result: response.data
        };

        await completeIdempotency(idempotencyKey, result);

        return res.json(result);

    } catch (error) {
        if (error.message === "IDEMPOTENCY_KEY_CONFLICT") {
            return res.status(409).json({
                success: false,
                message: "Idempotency key already used for a different operation."
            });
        }

        console.error("Reattempt error:", error.message);

        return res.status(error.response?.status || 500).json({
            success: false,
            message: "Reattempt failed or requires TMS status verification."
        });
    }
});


// Update delivery address
router.post("/:awb/address", async (req, res) => {
    const awb = req.params.awb;
    const { line1, landmark, city, pincode } = req.body;
    const idempotencyKey = req.get("Idempotency-Key");

    try {
        if (!line1 || !city || !pincode) {
            return res.status(400).json({
                success: false,
                message: "Address, city and pincode are required"
            });
        }

        if (!idempotencyKey) {
            return res.status(400).json({
                success: false,
                message: "Idempotency-Key header is required"
            });
        }

        const requestData = { line1, landmark, city, pincode };

        const operation = await startIdempotency(
            idempotencyKey,
            awb,
            "address",
            requestData
        );

        if (!operation.isNew) {
            if (operation.record.status === "completed") {
                return res.json(operation.record.response_json);
            }

            return res.status(409).json({
                success: false,
                message: "Duplicate or pending operation. Verify TMS status."
            });
        }

        const response = await tmsRequest(
            "POST",
            `/v1/shipments/${encodeURIComponent(awb)}/address`,
            requestData,
            {
                headers: {
                    "Idempotency-Key": idempotencyKey
                }
            }
        );

        const result = {
            success: true,
            result: response.data
        };

        await completeIdempotency(idempotencyKey, result);

        return res.json(result);

    } catch (error) {
        if (error.message === "IDEMPOTENCY_KEY_CONFLICT") {
            return res.status(409).json({
                success: false,
                message: "Idempotency key conflict."
            });
        }

        console.error("Address update error:", error.message);

        return res.status(error.response?.status || 500).json({
            success: false,
            message: "Address update failed or requires TMS verification."
        });
    }
});


// Change payment mode to prepaid
router.post("/:awb/payment-mode", async (req, res) => {
    const awb = req.params.awb;
    const requestData = { mode: "prepaid" };
    const idempotencyKey = req.get("Idempotency-Key");

    try {
        if (!idempotencyKey) {
            return res.status(400).json({
                success: false,
                message: "Idempotency-Key header is required"
            });
        }

        const operation = await startIdempotency(
            idempotencyKey,
            awb,
            "payment-mode",
            requestData
        );

        if (!operation.isNew) {
            if (operation.record.status === "completed") {
                return res.json(operation.record.response_json);
            }

            return res.status(409).json({
                success: false,
                message: "Duplicate or pending operation. Verify TMS status."
            });
        }

        const response = await tmsRequest(
            "POST",
            `/v1/shipments/${encodeURIComponent(awb)}/payment-mode`,
            requestData,
            {
                headers: {
                    "Idempotency-Key": idempotencyKey
                }
            }
        );

        const result = {
            success: true,
            result: response.data
        };

        await completeIdempotency(idempotencyKey, result);

        return res.json(result);

    } catch (error) {
        if (error.message === "IDEMPOTENCY_KEY_CONFLICT") {
            return res.status(409).json({
                success: false,
                message: "Idempotency key conflict."
            });
        }

        console.error("Payment update error:", error.message);

        return res.status(error.response?.status || 500).json({
            success: false,
            message: "Payment update failed or requires TMS verification."
        });
    }
});


// Customer opt-out
router.post("/:awb/opt-out", async (req, res) => {
    const awb = req.params.awb;
    const requestData = {};
    const idempotencyKey = req.get("Idempotency-Key");

    try {
        if (!idempotencyKey) {
            return res.status(400).json({
                success: false,
                message: "Idempotency-Key header is required"
            });
        }

        const operation = await startIdempotency(
            idempotencyKey,
            awb,
            "opt-out",
            requestData
        );

        if (!operation.isNew) {
            if (operation.record.status === "completed") {
                return res.json(operation.record.response_json);
            }

            return res.status(409).json({
                success: false,
                message: "Duplicate or pending operation. Verify TMS status."
            });
        }

        const response = await tmsRequest(
            "POST",
            `/v1/shipments/${encodeURIComponent(awb)}/opt-out`,
            {},
            {
                headers: {
                    "Idempotency-Key": idempotencyKey
                }
            }
        );

        const result = {
            success: true,
            result: response.data
        };

        await completeIdempotency(idempotencyKey, result);

        return res.json(result);

    } catch (error) {
        if (error.message === "IDEMPOTENCY_KEY_CONFLICT") {
            return res.status(409).json({
                success: false,
                message: "Idempotency key conflict."
            });
        }

        console.error("Opt-out error:", error.message);

        return res.status(error.response?.status || 500).json({
            success: false,
            message: "Opt-out failed or requires TMS verification."
        });
    }
});


// Check pincode serviceability
router.get("/pincodes/:pincode", async (req, res) => {
    try {
        const response = await tmsRequest(
            "GET",
            `/v1/pincodes/${encodeURIComponent(req.params.pincode)}`
        );

        res.json({
            success: true,
            result: response.data
        });

    } catch (error) {
        console.error("Pincode check error:", error.message);

        res.status(error.response?.status || 500).json({
            success: false,
            message: error.response?.data || "Pincode check failed"
        });
    }
});

export default router;
