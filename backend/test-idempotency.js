import { randomUUID } from "crypto";
import pool from "./src/config/db.js";

import {
    startIdempotency,
    completeIdempotency
} from "./src/services/idempotencyService.js";

const test = async () => {
    try {
        const key = randomUUID();

        const requestData = {
            date: "2026-12-23",
            slot: "afternoon"
        };

        // First request
        const first = await startIdempotency(
            key,
            "TEST_AWB_001",
            "reattempt",
            requestData
        );

        console.log("First request:", first.isNew);

        // Duplicate request with same key
        const second = await startIdempotency(
            key,
            "TEST_AWB_001",
            "reattempt",
            requestData
        );

        console.log("Duplicate request:", second.isNew);

        await completeIdempotency(key, {
            success: true,
            status: "REATTEMPT_SCHEDULED"
        });

        console.log("Idempotency test completed!");

    } catch (error) {
        console.error("Test failed:", error.message);
    } finally {
        await pool.end();
    }
};

test();