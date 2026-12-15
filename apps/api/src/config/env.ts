import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(4000),
  MONGODB_URI: z.string().min(1),
  MONGODB_URI_TEST: z.string().optional(),
  API_URL: z.string().url().default("http://localhost:4000"),
  FRONTEND_URL: z.string().url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  GOOGLE_AI_API_KEY: z.string().optional(),
  UPLOAD_DIR: z.string().default("./uploads"),
  MAX_FILE_SIZE_MB: z.coerce.number().default(15),
  EMBEDDING_PROVIDER: z.string().optional(),
  VECTOR_STORE: z.string().optional(),

    GEMINI_API_KEY: z.string().optional(),
  GEMINI_ENABLED: z.enum(["true", "false"]).optional(),
});

export const env = envSchema.parse(process.env);