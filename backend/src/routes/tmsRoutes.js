
import express from "express";
import tmsRequest from "../config/tmsRequest.js";

const router = express.Router();

// Fetch NDR events from TMS
router.get("/ndr", async (req, res) => {
    try {
        const {
            status = "open",
            page = 1,
            per_page = 50
        } = req.query;

        const response = await tmsRequest("GET", "/v1/ndr", null, {
            params: {
                status,
                page,
                per_page
            }
        });

        res.json({
            success: true,
            ...response.data
        });

    } catch (error) {
        console.error("TMS NDR error:", error.message);

        res.status(error.response?.status || 500).json({
            success: false,
            message: "Unable to fetch NDR events from TMS"
        });
    }
});

// Fetch shipment details from TMS
router.get("/shipments/:awb", async (req, res) => {
    try {
        const response = await tmsRequest(
            "GET",
            `/v1/shipments/${encodeURIComponent(req.params.awb)}`
        );

        res.json({
            success: true,
            shipment: response.data
        });

    } catch (error) {
        console.error("TMS shipment request failed:", {
            status: error.response?.status || "NETWORK_ERROR"
        });

        res.status(error.response?.status || 500).json({
            success: false,
            message: "Unable to fetch shipment from TMS"
        });
    }
});

export default router;
