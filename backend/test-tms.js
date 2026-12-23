
import tmsClient from "./src/config/tmsClient.js";

async function testTMS() {
  try {
    console.log("Connecting to Dellivery TMS...\n");

    const response = await tmsClient.get("/v1/ndr", {
      params: {
        status: "open",
        page: 1,
        per_page: 5
      }
    });

    console.log("TMS Connection Successful!");
    console.log("Response Status:", response.status);
    console.log("Response Data:");

    console.log(
      JSON.stringify(response.data, null, 2)
    );

  } catch (error) {
    console.error("TMS Connection Failed!");

    console.error(
      "Status:",
      error.response?.status || "Network error"
    );

    console.error(
      "Message:",
      error.response?.data || error.message
    );
  }
}

testTMS();
