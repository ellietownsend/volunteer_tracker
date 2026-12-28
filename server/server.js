import dotenv from "dotenv";
import path from "path";
import { existsSync } from "fs";
import { fileURLToPath } from "url";
import express from "express";
import { createApp } from "./app.js";

dotenv.config();

const app = createApp();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistPath = path.resolve(__dirname, "../client/dist");
const clientIndexPath = path.join(clientDistPath, "index.html");

app.use(express.static(clientDistPath));

app.use((req, res, next) => {
  const isApiRequest =
    req.path === "/api" ||
    req.path.startsWith("/api/") ||
    req.path === "/auth" ||
    req.path.startsWith("/auth/") ||
    req.path === "/draftemails" ||
    req.path.startsWith("/draftemails/");

  if (req.method !== "GET" || isApiRequest || !req.accepts("html")) {
    return next();
  }

  if (!existsSync(clientIndexPath)) {
    return res.status(503).send("Frontend build not found. Run `npm run build` from the project root.");
  }

  return res.sendFile(clientIndexPath);
});

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});