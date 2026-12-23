import { detectCustomerIntent } from "./src/agents/geminiAgent.js";

const testMessages = [
    "Can you deliver tomorrow?",
    "Yes, please schedule delivery tomorrow morning.",
    "Maybe I will pay online.",
    "Yes, send me the prepaid payment link.",
    "I don't want this order. Please return it.",
    "Please stop contacting me."
];

async function testIntent() {
    for (const message of testMessages) {
        console.log("\nCustomer:", message);

        const result = await detectCustomerIntent(message);

        console.log("Detected Intent:", result);
    }
}

testIntent();