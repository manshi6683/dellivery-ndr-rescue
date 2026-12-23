
import express from "express";
import pool from "../config/db.js";

const router = express.Router();

// Get all shipments
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT * FROM shipments ORDER BY created_at DESC"
    );

    res.json({
      success: true,
      total: result.rows.length,
      shipments: result.rows
    });
  } catch (error) {
    console.error("Shipment fetch error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to fetch shipments"
    });
  }
});

// Get shipment by AWB
router.get("/:awb", async (req, res) => {
  try {
    const { awb } = req.params;

    const result = await pool.query(
      "SELECT * FROM shipments WHERE awb = $1",
      [awb]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Shipment not found"
      });
    }

    res.json({
      success: true,
      shipment: result.rows[0]
    });
  } catch (error) {
    console.error("Shipment fetch error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to fetch shipment"
    });
  }
});

export default router;
