// Imported first by server.js so every other module sees the loaded variables.
import dotenv from "dotenv";

dotenv.config({ quiet: true });

// The publishable key is often only set under its frontend name.
if (!process.env.CLERK_PUBLISHABLE_KEY && process.env.VITE_CLERK_PUBLISHABLE_KEY) {
  process.env.CLERK_PUBLISHABLE_KEY = process.env.VITE_CLERK_PUBLISHABLE_KEY;
}

export const hasClerkKeys = Boolean(
  process.env.CLERK_PUBLISHABLE_KEY?.startsWith("pk_") &&
  process.env.CLERK_SECRET_KEY?.startsWith("sk_")
);

export const isProduction =
  process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
