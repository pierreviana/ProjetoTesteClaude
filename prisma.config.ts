import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node --import tsx prisma/seed.ts",
  },
  // Migrations/seeds need a direct (non-pooled) connection; the app uses the
  // pooled DATABASE_URL at runtime (serverless on Vercel). DIRECT_URL is
  // optional: locally both are the same database.
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
