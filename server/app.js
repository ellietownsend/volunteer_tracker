import express from "express";
import cors from "cors";
import googleRoutes from "./google-api.js";
import groqRoutes from "./groq-api.js";

export function createApp() {
  const app = express();

  app.use(cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    allowedHeaders: ["Content-Type", "Authorization"],
  }));
  app.use(express.json());
  app.use("/api", groqRoutes);
  app.use("/api", googleRoutes);
  app.use(googleRoutes);

  return app;
}
