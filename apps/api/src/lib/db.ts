import mongoose from "mongoose";
import { env } from "../config/env.js";
import { logger } from "./logger.js";

export async function connectDB() {
  if (mongoose.connection.readyState >= 1) return mongoose.connection;
  await mongoose.connect(env.MONGODB_URI);
  logger.info("MongoDB connected");
  return mongoose.connection;
}