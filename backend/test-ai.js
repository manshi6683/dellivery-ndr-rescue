
import { generateAgentReply } from "./src/agents/geminiAgent.js";

const shipment = {
  awb: "TEST_AWB",
  status: "NDR"
};

async function testAI() {
  const testMessages = [
    {
      language: "English",
      message: "My delivery was not completed. Can you help me?"
    },
    {
      language: "Hindi",
      message: "मेरा पार्सल अभी तक नहीं आया है।"
    },
    {
      language: "Hinglish",
      message: "Mera parcel deliver nahi hua, kya aap help kar sakte ho?"
    },
    {
      language: "Tamil",
      message: "எனது பார்சல் இன்னும் வரவில்லை. உதவி செய்ய முடியுமா?"
    }
  ];

  for (const test of testMessages) {
    console.log(`\nTesting ${test.language}...`);

    const reply = await generateAgentReply(
      test.message,
      shipment
    );

    console.log("AI Reply:", reply);
  }
}

testAI();
