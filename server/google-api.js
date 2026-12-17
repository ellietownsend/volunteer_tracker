import crypto from "crypto";
import express from "express";
import { google } from "googleapis";
import supabase from "./supabase-client.js";
import { requireAuth } from "./auth-middleware.js";

export const stateStore = new Map();
const failedContactUpdates = new Set();

const router = express.Router();

class GoogleNotConnectedError extends Error {}

function createOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

async function getRefreshToken(uid) {
  const { data, error } = await supabase
    .from("tokens")
    .select("refresh_token")
    .eq("uid", uid)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to retrieve Google token: ${error.message}`);
  }

  if (!data?.refresh_token) {
    throw new Error("No Google refresh token found for this user.");
  }

  return data.refresh_token;
}

async function refreshTokenExists(uid) {
  const { data, error } = await supabase
    .from("tokens")
    .select("refresh_token")
    .eq("uid", uid)
    .maybeSingle();

  if (error) {
    return { found: false, error: error.message };
  }

  return { found: Boolean(data?.refresh_token), error: null };
}

async function storeTokenInDatabase(uid, refreshToken) {
  const { error } = await supabase
    .from("tokens")
    .upsert(
      { uid, refresh_token: refreshToken },
      { onConflict: "uid" }
    );

  return error
    ? { success: false, error: error.message }
    : { success: true, error: null };
}

export async function getGmailClient(uid) {
  const refreshToken = await getRefreshToken(uid);
  if (!refreshToken) {
    throw new GoogleNotConnectedError("No Google refresh token found for this user.");
  }

  const auth = createOAuth2Client();
  auth.setCredentials({ refresh_token: refreshToken });

  try {
    await auth.getAccessToken();
  } catch (error) {
    if (error.response?.data?.error === "invalid_grant") {
      throw new GoogleNotConnectedError("Google access has expired or was revoked.");
    }
    throw error;
  }

  return google.gmail({ version: "v1", auth });
}

/**
 * @route POST /auth/google/start
 * @summary Start connecting Gmail. Returns the Google consent page URL.
 */
router.post("/auth/google/start", requireAuth, (req, res) => {
  const state = crypto.randomBytes(32).toString("hex");
  stateStore.set(state, req.user.id);

  const oauth2Client = createOAuth2Client();
  const url = oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: ["https://www.googleapis.com/auth/gmail.compose"],
    state,
  });

  return res.json({ url });
});

/**
 * @route GET /auth/google/status
 * @summary Report whether the user has a saved Google token
 */
router.get("/auth/google/status", requireAuth, async (req, res) => {
  const { found, error } = await refreshTokenExists(req.user.id);

  if (error) {
    console.error("Failed to check login status:", error);
    return res.status(500).json({ connected: false, error: "Status check failed" });
  }

  return res.json({ connected: found });
});

/**
 * @route GET /auth/google/callback
 * @summary Google redirects here after consent. Swaps the code for tokens and saves them.
 */
router.get(["/auth/google/callback", "/api/auth/google/callback"], async (req, res) => {
  const { code, state } = req.query;

  if (!code) {
    return res.status(400).send("Missing code");
  }

  if (!state || !stateStore.has(state)) {
    return res.status(400).send("Invalid state parameter");
  }

  const uid = stateStore.get(state);
  stateStore.delete(state);

  try {
    const oauth2Client = createOAuth2Client();
    const { tokens } = await oauth2Client.getToken(code);

    if (!tokens.refresh_token) {
      return res.status(500).send("Google authentication failed");
    }

    const result = await storeTokenInDatabase(uid, tokens.refresh_token);

    if (!result.success) {
      console.error("Failed to save refresh token:", result.error);
      return res.status(500).send("Unable to save Google credentials");
    }

    return res.redirect(`${process.env.CLIENT_ORIGIN || "http://localhost:5173"}/dashboard`);
  } catch (error) {
    console.error("Error occurred while fetching tokens:", error.message);
    return res.status(500).send("Google authentication failed");
  }
});

function findProblem(email) {
  const { to, subject, body } = email ?? {};
  const isText = (value) => typeof value === "string" && value.trim() !== "";

  if (![to, subject, body].every(isText)) return "Missing to, subject, or body";
  if (!EMAIL_ADDRESS.test(to)) return "Invalid email address";
  return null;
}

function encodeMessage(rawMessage) {
  return Buffer.from(rawMessage).toString("base64url");
}

async function saveVolunteerContactDate(email, contactedAt) {
  const { data, error } = await supabase
    .from("hours")
    .update({ last_contacted_at: contactedAt })
    .eq("email", email)
    .select("email")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error("Volunteer contact date was not saved.");
  }

  return true;
}

/**
 * @route POST /draftemails
 * @summary Create a Gmail draft for each email and record the contact date. Does not send.
 * @param {Object[]} req.body.generatedEmails - Emails with to, subject, greeting, body, closing
 * @return {Object} 200 - status is "success", or "partial_success" if some drafts failed
 * @return {Object} 400 - No emails provided
 * @return {Object} 403 - Google is not connected, or access has expired
 * @return {Object} 409 - A draft was created but its contact date was not saved
 * @return {Object} 413 - Too many emails
 * @return {Object} 500 - No drafts could be created
 */
router.post("/draftemails", requireAuth, async (req, res) => {
  const generatedEmails = req.body?.generatedEmails;

  if (!Array.isArray(generatedEmails) || generatedEmails.length === 0) {
    return res.status(400).json({ error: "No emails provided" });
  }
  if (generatedEmails.length > MAX_EMAILS) {
    return res.status(413).json({ error: `Send at most ${MAX_EMAILS} emails at a time.` });
  }

  try {
    const gmail = await getGmailClient(req.user.id);

    const results = [];
    for (const email of generatedEmails) {
      results.push(await processEmail(gmail, req.user.id, email));
    }

    const successful = results.filter((result) => result.success).length;
    const summary = {
      total: results.length,
      successful,
      failed: results.length - successful,
    };

    if (results.some((result) => result.code === "DRAFT_DATE_SAVE_FAILED")) {
      return res.status(409).json({
        code: "DRAFT_DATE_SAVE_FAILED",
        status: "partial_success",
        summary,
        results,
      });
    }

    if (successful === 0) {
      return res.status(500).json({
        status: "failed",
        error: "No drafts could be created.",
        summary,
        results,
      });
    }

    return res.json({
      status: summary.failed > 0 ? "partial_success" : "success",
      summary,
      results,
    });
  } catch (error) {
    if (error instanceof GoogleNotConnectedError) {
      return res.status(403).json({
        code: "GOOGLE_NOT_CONNECTED",
        error: "Please connect your Google account again.",
      });
    }

    console.error("Draft email process failed:", error.message);
    return res.status(500).json({ error: "Failed to draft emails." });
  }
});


export default router;