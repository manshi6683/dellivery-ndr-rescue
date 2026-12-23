
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

// Generate conversational AI reply
export async function generateAgentReply(customerMessage) {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: customerMessage,
      config: {
        systemInstruction: `
You are Dellivery's AI Delivery Rescue Assistant.

Help customers resolve failed deliveries politely.

Support English, Hindi, Hinglish and Tamil.
Reply naturally in the customer's preferred language.

Rules:
1. Ask only one question at a time.
2. For address correction, collect house number, landmark, city and pincode.
3. For reattempt, collect preferred delivery date and slot.
4. Available slots: morning, afternoon and evening.
5. Never promise refunds, discounts or compensation.
6. Never ask for OTPs, passwords or banking credentials.
7. Respect customer refusal.
8. Politely end abusive conversations.
9. Respect STOP and opt-out requests.
10. Allow only one reminder.
11. Never invent shipment updates or claim an action succeeded without confirmation.
12. Keep replies short and conversational.
`
      }
    });

    return response.text;

  } catch (error) {
    console.error("Gemini AI error:", error.message);

    return "Sorry, I am unable to process your request right now. Please try again.";
  }
}

// Detect intent and extract reattempt details
export async function detectCustomerIntent(customerMessage) {
  try {
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).format(new Date());

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: customerMessage,
      config: {
        systemInstruction: `
You are an intent detection system for Dellivery.

Today's date in India is ${today}.

Return ONLY valid JSON:

{
  "intent": "reattempt",
  "customer_confirmed": false,
  "date": null,
  "slot": null,
  "line1": null,
  "landmark": null,
  "city": null,
  "pincode": null
}

Allowed intents:
reattempt, address_update, prepaid, rto, opt_out, unknown.

Rules:
Rules:
1. Extract delivery date as YYYY-MM-DD.
2. Understand today, tomorrow and day after tomorrow.
3. Extract slot only as morning, afternoon or evening.
4. Missing date or slot must be null, unless they are available in the previous context.
5. A preferred date or slot is NOT confirmation.
6. Set customer_confirmed true only when the customer explicitly agrees to the requested delivery date and slot.
7. If previous date and slot are provided and the customer replies "yes", "confirm", "haan", "जी हाँ" or an equivalent clear agreement, set customer_confirmed true.
8. When confirming with a short reply like "Yes", preserve the previous date and slot in the JSON response.
9. If the customer changes the date or slot, set customer_confirmed false.
10. If the customer asks a question or expresses uncertainty, set customer_confirmed false.
11. STOP or equivalent requests must return opt_out and true.
12. Never invent missing details.
13. Return all four JSON fields.
14. For address_update intent, extract line1, landmark, city and pincode.
15. line1 must contain house number and street details.
16. If any address field is missing, return null for that field.
17. Pincode must be a 6-digit Indian pincode.
18. Never invent or guess address details.
19. Preserve previously provided address fields when the customer supplies only one missing field.
`
      }
    });

    let rawResponse = response.text.trim();

    // Remove Markdown JSON code fences if Gemini adds them
    rawResponse = rawResponse
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/, "")
      .replace(/\s*```$/, "")
      .trim();

    const result = JSON.parse(rawResponse);
    const allowedIntents = [
      "reattempt",
      "address_update",
      "prepaid",
      "rto",
      "opt_out",
      "unknown"
    ];

    if (!allowedIntents.includes(result.intent)) {
      return {
        intent: "unknown",
        customer_confirmed: false,
        date: null,
        slot: null
      };
    }

    return {
      intent: result.intent,
      customer_confirmed: result.customer_confirmed === true,

      date: /^\d{4}-\d{2}-\d{2}$/.test(result.date || "")
        ? result.date
        : null,

      slot: ["morning", "afternoon", "evening"].includes(result.slot)
        ? result.slot
        : null,

      line1: typeof result.line1 === "string"
        ? result.line1.trim()
        : null,

      landmark: typeof result.landmark === "string"
        ? result.landmark.trim()
        : null,

      city: typeof result.city === "string"
        ? result.city.trim()
        : null,

      pincode: /^\d{6}$/.test(result.pincode || "")
        ? result.pincode
        : null
    };

  } catch (error) {
    console.error("Intent detection error:", error.message);

    return {
      intent: "unknown",
      customer_confirmed: false,
      date: null,
      slot: null,
      line1: null,
      landmark: null,
      city: null,
      pincode: null
    };
  }
}
