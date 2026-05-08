import dotenv from "dotenv";
import { loadEnv } from "./env";

dotenv.config();

export const config = loadEnv();