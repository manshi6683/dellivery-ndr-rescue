import express from "express";
import pool from "../config/db.js";
import {
  generateAgentReply,
  detectCustomerIntent
} from "../agents/geminiAgent.js";
import { maskPII } from "../utils/piiMask.js";
import { saveOutcome } from "../services/outcomeService.js";
import tmsRequest from "../config/tmsRequest.js";
import {
  startIdempotency,
  completeIdempotency,
  createRequestHash
} from "../services/idempotencyService.js";
import { validateReattempt } from "../utils/reattemptValidation.js";
import { getEvalSession } from "../services/evalSessionStore.js";

const router = express.Router();

// Get all conversations
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT c.*, s.awb, s.customer_name
       FROM conversations c
       JOIN shipments s ON c.shipment_id = s.id
       ORDER BY c.created_at DESC`
    );

    res.json({
      success: true,
      total: result.rows.length,
      conversations: result.rows
    });
  } catch (error) {
    console.error("Fetch conversations error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to fetch conversations"
    });
  }
});

// Create a new conversation
router.post("/", async (req, res) => {
  try {
    const { awb, language = "English" } = req.body;

    if (!awb) {
      return res.status(400).json({
        success: false,
        message: "AWB is required"
      });
    }

    const shipment = await pool.query(
      "SELECT id FROM shipments WHERE awb = $1",
      [awb]
    );

    if (shipment.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Shipment not found"
      });
    }

    const result = await pool.query(
      `INSERT INTO conversations (shipment_id, language)
       VALUES ($1, $2)
       RETURNING *`,
      [shipment.rows[0].id, language]
    );

    res.status(201).json({
      success: true,
      conversation: result.rows[0]
    });

  } catch (error) {
    console.error("Create conversation error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to create conversation"
    });
  }
});

// Add customer message and generate AI reply
router.post("/:id/messages", async (req, res) => {
  try {
    const { id } = req.params;
    const { sender, message_text } = req.body;
    const evalApiKey =
      process.env.ENABLE_EVAL_API === "true"
        ? (
          req.headers["x-eval-tms-api-key"] ||
          getEvalSession(id)
        )
        : null;
    const requestTms = (method, url, data = null, config = {}) =>
      tmsRequest(method, url, data, config, evalApiKey);
    if (
      typeof sender !== "string" ||
      typeof message_text !== "string" ||
      !sender.trim() ||
      !message_text.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Sender and message text are required"
      });
    }
    if (!["customer", "human"].includes(sender.trim().toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: "Sender must be customer or human"
      });
    }

    const conversation = await pool.query(
      `SELECT
         c.id,
         c.human_takeover,
         c.status AS conversation_status,
         TO_CHAR(c.reattempt_date, 'YYYY-MM-DD') AS reattempt_date,
         c.reattempt_slot,
         c.reattempt_confirmed,
         c.address_line1,
         c.address_landmark,
         c.address_city,
         c.address_pincode,
         c.address_confirmed,
         c.prepaid_pending,
         s.awb,
         s.status AS shipment_status
       FROM conversations c
       JOIN shipments s ON c.shipment_id = s.id
       WHERE c.id = $1`,
      [id]
    );

    if (conversation.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found"
      });
    }

    const currentConversation = conversation.rows[0];

    if (currentConversation.conversation_status === "opted_out") {
      return res.status(403).json({
        success: false,
        message: "Customer has opted out. Further messages are blocked."
      });
    }

    if (currentConversation.conversation_status === "resolved") {
      return res.status(409).json({
        success: false,
        message: "This conversation is already resolved."
      });
    }
    if (
      sender.trim().toLowerCase() === "human" &&
      currentConversation.human_takeover !== true
    ) {
      return res.status(403).json({
        success: false,
        message: "Human takeover is required before sending agent replies."
      });
    }

    // Save incoming message
    const result = await pool.query(
      `INSERT INTO messages
       (conversation_id, sender, message_text)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [id, sender.trim(), message_text.trim()]
    );

    let aiReply = null;
    let detectedIntent = null;

    // Process customer messages only when AI has control
    if (
      sender.trim().toLowerCase() === "customer" &&
      currentConversation.human_takeover !== true
    ) {

      const safeMessage = maskPII(message_text);

      // Keep pincode extraction local because maskPII masks six-digit numbers.
      const localPincodeMatch = message_text.match(/\b\d{6}\b/);

      // Build intent context
      const intentContext = `
Previous requested delivery date:
${currentConversation.reattempt_date || "Not provided"}

Previous requested delivery slot:
${currentConversation.reattempt_slot || "Not provided"}

Customer's latest message:
${safeMessage}
`;

      detectedIntent = await detectCustomerIntent(intentContext);

      // Preserve previously collected address details
      detectedIntent.line1 =
        detectedIntent.line1 || currentConversation.address_line1;

      detectedIntent.landmark =
        detectedIntent.landmark || currentConversation.address_landmark;

      detectedIntent.city =
        detectedIntent.city || currentConversation.address_city;

      detectedIntent.pincode =
        localPincodeMatch?.[0] ||
        detectedIntent.pincode ||
        currentConversation.address_pincode;

      // Confirmation words
      const confirmationWords = [
        "yes",
        "yes i confirm",
        "confirm",
        "confirmed",
        "haan",
        "han",
        "जी हाँ",
        "हाँ",
        "சரி",
        "ஆம்"
      ];

      const normalizedMessage = safeMessage
        .trim()
        .toLowerCase()
        .replace(/[.,!?।]/g, "");

      // Check whether an address is awaiting confirmation
      const addressPending =
        Boolean(
          conversation.rows[0].address_line1 ||
          conversation.rows[0].address_landmark ||
          conversation.rows[0].address_city ||
          conversation.rows[0].address_pincode
        ) &&
        conversation.rows[0].address_confirmed !== true;

      // Address workflow takes priority whenever address is pending
      if (addressPending) {
        detectedIntent.intent = "address_update";

        detectedIntent.customer_confirmed =
          confirmationWords.includes(normalizedMessage);

      }

      // Prepaid confirmation
      else if (currentConversation.prepaid_pending) {
        if (confirmationWords.includes(normalizedMessage)) {
          detectedIntent.intent = "prepaid";
          detectedIntent.customer_confirmed = true;
        }
      }
      // Reattempt confirmation only when address/prepaid is not pending
      else if (
        currentConversation.reattempt_date &&
        currentConversation.reattempt_slot &&
        confirmationWords.includes(normalizedMessage)
      ) {
        detectedIntent.intent = "reattempt";
        detectedIntent.customer_confirmed = true;
        detectedIntent.date = currentConversation.reattempt_date;
        detectedIntent.slot = currentConversation.reattempt_slot;
      }

      // -----------------------------------
      // CUSTOMER OPT-OUT
      // -----------------------------------

      if (
        detectedIntent.intent === "opt_out" &&
        detectedIntent.customer_confirmed
      ) {
        const idempotencyKey = `conversation-${id}-opt-out`;

        await pool.query(
          `UPDATE conversations
           SET status = 'opted_out'
           WHERE id = $1`,
          [id]
        );

        const operation = await startIdempotency(
          idempotencyKey,
          currentConversation.awb,
          "opt-out",
          {}
        );

        if (
          !operation.isNew &&
          operation.record.status !== "completed"
        ) {
          return res.status(409).json({
            success: false,
            message: "Opt-out is pending TMS verification."
          });
        }

        let optOutResult = operation.record.response_json;

        if (operation.isNew) {
          const response = await requestTms(
            "POST",
            `/v1/shipments/${encodeURIComponent(currentConversation.awb)}/opt-out`,
            {},
            {
              headers: {
                "Idempotency-Key": idempotencyKey
              }
            }
          );

          optOutResult = {
            success: true,
            result: response.data
          };

          await completeIdempotency(
            idempotencyKey,
            optOutResult
          );
        }

        await saveOutcome({
          conversationId: id,
          awb: currentConversation.awb,
          outcome: "opt_out",
          customerConfirmed: true,
          actionStatus: "completed"
        });

        return res.status(200).json({
          success: true,
          message: "Customer opted out successfully.",
          ai_reply: "Understood. We will not contact you again.",
          detected_intent: detectedIntent,
          tms_result: optOutResult
        });
      }

      // -----------------------------------
      // ADDRESS CORRECTION
      // -----------------------------------

      if (detectedIntent.intent === "address_update") {

        const {
          line1,
          landmark,
          city,
          pincode
        } = detectedIntent;

        // Collect address details locally
        await pool.query(
          `UPDATE conversations
           SET address_line1 = $1,
               address_landmark = $2,
               address_city = $3,
               address_pincode = $4,
               address_confirmed = FALSE
           WHERE id = $5`,
          [line1, landmark, city, pincode, id]
        );

        // Ask for missing details
        if (!line1) {
          aiReply = "Please share your house number and street address.";

        } else if (!landmark) {
          aiReply = "Please share a nearby landmark.";

        } else if (!city) {
          aiReply = "Please share your city.";

        } else if (!pincode) {
          aiReply = "Please share your 6-digit pincode.";

        } else if (!detectedIntent.customer_confirmed) {

          aiReply =
            `Please confirm your updated address: ${line1}, ${landmark}, ${city} - ${pincode}. Is this correct?`;

        } else {

          // Validate pincode serviceability
          const pincodeResponse = await requestTms(
            "GET",
            `/v1/pincodes/${encodeURIComponent(pincode)}`
          );

          const pincodeData = pincodeResponse.data;

          if (
            pincodeData.valid !== true ||
            pincodeData.serviceable !== true
          ) {

            aiReply =
              "Sorry, delivery is not available at this pincode. Please provide another serviceable pincode.";

          } else {

            // Generate stable idempotency key for this address
            const addressData = {
              line1,
              landmark,
              city,
              pincode
            };

            const addressHash = createRequestHash(addressData);

            const idempotencyKey =
              `conversation-${id}-address-${addressHash.slice(0, 16)}`;

            const operation = await startIdempotency(
              idempotencyKey,
              currentConversation.awb,
              "address-update",
              addressData
            );

            if (
              !operation.isNew &&
              operation.record.status !== "completed"
            ) {
              return res.status(409).json({
                success: false,
                message: "Address update is pending TMS verification."
              });
            }

            let tmsResult = operation.record.response_json;

            if (operation.isNew) {

              const response = await requestTms(
                "POST",
                `/v1/shipments/${encodeURIComponent(currentConversation.awb)}/address`,
                addressData,
                {
                  headers: {
                    "Idempotency-Key": idempotencyKey
                  }
                }
              );

              tmsResult = {
                success: true,
                result: response.data
              };

              await completeIdempotency(
                idempotencyKey,
                tmsResult
              );
            }

            // Update local conversation after successful TMS write
            await pool.query(
              `UPDATE conversations
               SET address_confirmed = TRUE,
                   status = 'resolved'
               WHERE id = $1`,
              [id]
            );

            await saveOutcome({
              conversationId: id,
              awb: currentConversation.awb,
              outcome: "address_update",
              customerConfirmed: true,
              actionStatus: "completed"
            });

            aiReply =
              "Your updated address has been successfully confirmed and submitted for delivery.";
          }
        }
      }
      // -----------------------------------
      // SWITCH PAYMENT MODE TO PREPAID
      // -----------------------------------

      else if (detectedIntent.intent === "prepaid") {

        if (!detectedIntent.customer_confirmed) {

          await pool.query(
            `UPDATE conversations
             SET prepaid_pending = TRUE
             WHERE id = $1`,
            [id]
          );

          aiReply =
            "Would you like to switch your payment mode from COD to prepaid? Please confirm.";

        } else {

          const idempotencyKey =
            `conversation-${id}-prepaid`;

          const operation = await startIdempotency(
            idempotencyKey,
            currentConversation.awb,
            "payment-mode",
            { mode: "prepaid" }
          );

          if (
            !operation.isNew &&
            operation.record.status !== "completed"
          ) {
            return res.status(409).json({
              success: false,
              message: "Payment mode update is pending TMS verification."
            });
          }

          let tmsResult = operation.record.response_json;

          if (operation.isNew) {

            const response = await requestTms(
              "POST",
              `/v1/shipments/${encodeURIComponent(currentConversation.awb)}/payment-mode`,
              { mode: "prepaid" },
              {
                headers: {
                  "Idempotency-Key": idempotencyKey
                }
              }
            );

            tmsResult = {
              success: true,
              result: response.data
            };

            await completeIdempotency(
              idempotencyKey,
              tmsResult
            );
          }

          await pool.query(
            `UPDATE conversations
             SET status = 'resolved',
                prepaid_pending = FALSE
             WHERE id = $1`,
            [id]
          );

          await saveOutcome({
            conversationId: id,
            awb: currentConversation.awb,
            outcome: "prepaid",
            customerConfirmed: true,
            actionStatus: "completed"
          });

          aiReply =
            `Your prepaid payment link has been generated successfully. Please complete your payment using the link shared by our delivery system.`;
        }
      }
      // -----------------------------------
      // REATTEMPT DELIVERY
      // -----------------------------------

      else if (detectedIntent.intent === "reattempt") {

        const previousDate = currentConversation.reattempt_date;
        const previousSlot = currentConversation.reattempt_slot;

        const requestedDate =
          detectedIntent.date || previousDate;

        const requestedSlot =
          detectedIntent.slot || previousSlot;

        if (!requestedDate || !requestedSlot) {

          await pool.query(
            `UPDATE conversations
             SET reattempt_date = $1,
                 reattempt_slot = $2,
                 reattempt_confirmed = FALSE
             WHERE id = $3`,
            [requestedDate, requestedSlot, id]
          );

          aiReply = !requestedDate
            ? "Sure! Which date would you prefer for delivery?"
            : "Which delivery slot would you prefer: morning, afternoon or evening?";

        } else if (!detectedIntent.customer_confirmed) {

          await pool.query(
            `UPDATE conversations
             SET reattempt_date = $1,
                 reattempt_slot = $2,
                 reattempt_confirmed = FALSE
             WHERE id = $3`,
            [requestedDate, requestedSlot, id]
          );

          aiReply =
            `Please confirm your delivery for ${requestedDate} in the ${requestedSlot} slot.`;

        } else {

          const validation = validateReattempt(
            requestedDate,
            requestedSlot
          );

          if (!validation.valid) {

            aiReply =
              `${validation.message}. Please choose another delivery date or slot.`;

          } else {

            const idempotencyKey =
              `conversation-${id}-reattempt-${requestedDate}-${requestedSlot}`;

            const operation = await startIdempotency(
              idempotencyKey,
              currentConversation.awb,
              "reattempt",
              {
                date: requestedDate,
                slot: requestedSlot
              }
            );

            if (
              !operation.isNew &&
              operation.record.status !== "completed"
            ) {
              return res.status(409).json({
                success: false,
                message: "Reattempt is pending TMS verification."
              });
            }

            let tmsResult = operation.record.response_json;

            if (operation.isNew) {

              const response = await requestTms(
                "POST",
                `/v1/shipments/${encodeURIComponent(currentConversation.awb)}/reattempt`,
                {
                  date: requestedDate,
                  slot: requestedSlot,
                  note: "Customer confirmed through AI conversation"
                },
                {
                  headers: {
                    "Idempotency-Key": idempotencyKey
                  }
                }
              );

              tmsResult = {
                success: true,
                result: response.data
              };

              await completeIdempotency(
                idempotencyKey,
                tmsResult
              );
            }

            await pool.query(
              `UPDATE conversations
               SET reattempt_date = $1,
                   reattempt_slot = $2,
                   reattempt_confirmed = TRUE,
                   status = 'resolved'
               WHERE id = $3`,
              [requestedDate, requestedSlot, id]
            );

            await saveOutcome({
              conversationId: id,
              awb: currentConversation.awb,
              outcome: "reattempt",
              customerConfirmed: true,
              actionStatus: "completed"
            });

            aiReply =
              `Your delivery reattempt has been scheduled for ${requestedDate}, ${requestedSlot}.`;
          }
        }
      }

      // -----------------------------------
      // GENERATE GENERAL AI REPLY
      // -----------------------------------

      if (!aiReply) {
        aiReply = await generateAgentReply(safeMessage);
      }

      // Save AI response
      await pool.query(
        `INSERT INTO messages
         (conversation_id, sender, message_text)
         VALUES ($1, $2, $3)`,
        [id, "assistant", aiReply]
      );
    }

    res.status(201).json({
      success: true,
      customer_message: result.rows[0],
      ai_reply: aiReply,
      detected_intent: detectedIntent
    });

  } catch (error) {

    console.error("Message error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to process message"
    });
  }
});

// Get all messages of a conversation
router.get("/:id/messages", async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT *
       FROM messages
       WHERE conversation_id = $1
       ORDER BY created_at ASC`,
      [id]
    );

    res.json({
      success: true,
      total: result.rows.length,
      messages: result.rows
    });

  } catch (error) {

    console.error("Fetch messages error:", error.message);

    res.status(500).json({
      success: false,
      message: "Unable to fetch messages"
    });
  }
});

export default router;
