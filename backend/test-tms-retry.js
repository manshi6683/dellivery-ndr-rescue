
import dotenv from "dotenv";
import tmsRequest from "./src/config/tmsRequest.js";

dotenv.config();

try {
  console.log("Testing TMS through retry handler...");

  const response = await tmsRequest(
    "GET",
    "/v1/shipments/DLV81B3100000"
  );

  console.log("Status:", response.status);
  console.log("Shipment:", response.data);

} catch (error) {
  console.log("Status:", error.response?.status);
  console.log("Error:", error.message);
}
