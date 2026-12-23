
import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

const tmsClient = axios.create({
  baseURL: process.env.TMS_BASE_URL,
  timeout: 15000,
  headers: {
    Authorization: `Bearer ${process.env.TMS_API_KEY}`,
    "Content-Type": "application/json"
  }
});

export default tmsClient;
