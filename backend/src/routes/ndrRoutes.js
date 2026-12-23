
import express from "express";
import pool from "../config/db.js";

const router = express.Router();

// Get NDR events for a shipment
router.get("/:awb", async (req, res) => {
  try {
    const { awb } = req.params;

    const result = await pool.query(
      `SELECT n.*
       FROM ndr_events n
       JOIN shipments s ON n.shipment_id = s.id
       WHERE s.awb = $1
       ORDER BY n.created_at DESC`,
      [awb]
    );

    res.json({
      success: true,
      total: result.rows.length,
      events: result.rows
    });
  } catch (error) {
    console.error("NDR events error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to fetch NDR events"
    });
  }
});

export default router;
