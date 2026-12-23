
import dotenv from "dotenv";
import axios from "axios";

dotenv.config();

const client = axios.create({
  baseURL: process.env.TMS_BASE_URL,
  timeout: 15000,
  headers: {
    Authorization: `Bearer ${process.env.TMS_API_KEY}`,
    "Content-Type": "application/json"
  }
});

try {
  console.log("Testing direct TMS shipment endpoint...");

  const response = await client.get(
    "/v1/shipments/DLV81B3100000"
  );

  console.log("Status:", response.status);
  console.log("Shipment:", response.data);

} catch (error) {
  console.log("Status:", error.response?.status);
  console.log("Error:", error.message);
  console.log("Response:", error.response?.data);
}
