
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import helmet from "helmet";

import shipmentRoutes from "./routes/shipmentRoutes.js";
import ndrRoutes from "./routes/ndrRoutes.js";
import conversationRoutes from "./routes/conversationRoutes.js";
import tmsRoutes from "./routes/tmsRoutes.js";
import tmsActionRoutes from "./routes/tmsActionRoutes.js";
import outcomeRoutes from "./routes/outcomeRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import takeoverRoutes from "./routes/takeoverRoutes.js";
import evalRoutes from "./routes/evalRoutes.js";
import initDb from "./config/initDb.js";

import {
  processPendingReminders,
  processUnansweredReminders
} from "./services/reminderService.js";

dotenv.config();

const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());

// Routes
app.use("/api/shipments", shipmentRoutes);
app.use("/api/ndr", ndrRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/tms", tmsRoutes);
app.use("/api/tms/actions", tmsActionRoutes);
app.use("/api/outcomes", outcomeRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/conversations", takeoverRoutes);
app.use("/api/eval", evalRoutes);

// Home API
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Dellivery NDR Rescue API is running!"
  });
});

// Health check
app.get("/health", (req, res) => {
  res.json({
    status: "OK",
    service: "Dellivery NDR Rescue Backend"
  });
});

// Start server
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await initDb();

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);

      processPendingReminders();
      processUnansweredReminders();

      setInterval(() => {
        processPendingReminders();
        processUnansweredReminders();
      }, 60 * 1000);
    });
  } catch (error) {
    console.error("Database initialization failed:", error.message);
    process.exit(1);
  }
};

startServer();
