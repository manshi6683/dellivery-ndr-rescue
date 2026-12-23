
import pool from "../config/db.js";

const REMINDER_DELAY_MINUTES = 30;
const HANDOFF_DELAY_HOURS = 24;

export const processPendingReminders = async () => {
  try {
    const result = await pool.query(
      `SELECT c.id
       FROM conversations c
       WHERE c.status = 'active'
         AND c.human_takeover = FALSE
         AND c.reminder_sent = FALSE
         AND c.created_at <= NOW() - INTERVAL '${REMINDER_DELAY_MINUTES} minutes'
         AND NOT EXISTS (
           SELECT 1
           FROM messages m
           WHERE m.conversation_id = c.id
             AND m.sender = 'customer'
         )
       LIMIT 50`
    );

    for (const conversation of result.rows) {
      const client = await pool.connect();

      try {
        await client.query("BEGIN");

        const locked = await client.query(
          `UPDATE conversations
           SET reminder_sent = TRUE,
               reminder_due_at = NOW(),
               reminder_completed_at = NOW()
           WHERE id = $1
             AND status = 'active'
             AND reminder_sent = FALSE
           RETURNING id`,
          [conversation.id]
        );

        if (locked.rowCount === 0) {
          await client.query("ROLLBACK");
          continue;
        }

        await client.query(
          `INSERT INTO messages
           (conversation_id, sender, message_text)
           VALUES ($1, 'assistant', $2)`,
          [
            conversation.id,
            "Just checking in. Would you still like help arranging your delivery? Please reply whenever convenient."
          ]
        );

        await client.query("COMMIT");

      } catch (error) {
        await client.query("ROLLBACK");
        console.error("Reminder error:", error.message);
      } finally {
        client.release();
      }
    }
  } catch (error) {
    console.error("Reminder worker error:", error.message);
  }
};

// Transfer unanswered conversations to human agents
export const processUnansweredReminders = async () => {
  try {
    await pool.query(
      `UPDATE conversations c
       SET human_takeover = TRUE
       WHERE c.status = 'active'
         AND c.reminder_sent = TRUE
         AND c.reminder_completed_at <=
             NOW() - INTERVAL '${HANDOFF_DELAY_HOURS} hours'
         AND c.human_takeover = FALSE
         AND NOT EXISTS (
           SELECT 1
           FROM messages m
           WHERE m.conversation_id = c.id
             AND m.sender = 'customer'
             AND m.created_at > c.reminder_completed_at
         )`
    );
  } catch (error) {
    console.error("Human handoff error:", error.message);
  }
};
