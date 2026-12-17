import crypto from "crypto";
import express from "express";
import { google } from "googleapis";
import supabase from "./supabase-client.js";
import { requireAuth } from "./auth-middleware.js";

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_EMAILS = 100;

// One plain address: no spaces, line breaks, commas or angle brackets.
const EMAIL_ADDRESS = /^[^\s@,;<>"]+@[^\s@,;<>"]+$/;

// Maps each OAuth state value to the user who started that flow.
export const stateStore = new Map();

// Drafts that were created but whose contact date was not saved.
// Maps "userId:email" to the draft ID, so a retry does not create a second draft.
const draftsAwaitingDate = new Map();

const router = express.Router();

class GoogleNotConnectedError extends Error {}

function createOAuth2Client() {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
  );
}

// Returns the user's refresh token, or null if they have not connected Google.
async function findRefreshToken(uid) {
  const { data, error } = await supabase
    .from("tokens")
    .select("refresh_token")
    .eq("uid", uid)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to retrieve Google token: ${error.message}`);
  }

  return data?.refresh_token ?? null;
}

async function saveRefreshToken(uid, refreshToken) {
  const { error } = await supabase
    .from("tokens")
    .upsert({ uid, refresh_token: refreshToken }, { onConflict: "uid" });

  if (error) {
    throw new Error(`Failed to save Google token: ${error.message}`);
  }
}

export async function getGmailClient(uid) {
  const refreshToken = await findRefreshToken(uid);
  if (!refreshToken) {
    throw new GoogleNotConnectedError("No Google refresh token found for this user.");
  }

  const auth = createOAuth2Client();
  auth.setCredentials({ refresh_token: refreshToken });

  // Check the token now, so an expired one fails once instead of once per email.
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
  setTimeout(() => stateStore.delete(state), STATE_TTL_MS).unref();

  const url = createOAuth2Client().generateAuthUrl({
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
  try {
    const refreshToken = await findRefreshToken(req.user.id);
    return res.json({ connected: Boolean(refreshToken) });
  } catch (error) {
    console.error("Failed to check login status:", error.message);
    return res.status(500).json({ connected: false, error: "Status check failed" });
  }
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
  stateStore.delete(state); // Each state works only once.

  try {
    const { tokens } = await createOAuth2Client().getToken(code);
    if (!tokens.refresh_token) {
      throw new Error("Google did not return a refresh token.");
    }

    await saveRefreshToken(uid, tokens.refresh_token);
    return res.redirect(`${process.env.CLIENT_ORIGIN || "http://localhost:5173"}/dashboard`);
  } catch (error) {
    console.error("Google callback failed:", error.message);
    return res.status(500).send("Google authentication failed");
  }
});

// Email headers are ASCII only, so other characters (like é) must be encoded.
// Line breaks are removed because they could be used to add extra headers.
function encodeSubject(subject) {
  const singleLine = subject.replace(/[\r\n]+/g, " ");
  return /^[\x20-\x7E]*$/.test(singleLine)
    ? singleLine
    : `=?UTF-8?B?${Buffer.from(singleLine).toString("base64")}?=`;
}

function buildRawMessage({ to, subject, greeting, body, closing }) {
  const message = [
    `To: ${to}`,
    `Subject: ${encodeSubject(subject)}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: 8bit",
    "",
    [greeting || "", "", body, "", closing || ""].join("\r\n"),
  ].join("\r\n");

  return Buffer.from(message).toString("base64url");
}

// Returns a description of the problem, or null if the email can be drafted.
function findProblem(email) {
  const { to, subject, body } = email ?? {};
  const isText = (value) => typeof value === "string" && value.trim() !== "";

  if (![to, subject, body].every(isText)) return "Missing to, subject, or body";
  if (!EMAIL_ADDRESS.test(to)) return "Invalid email address";
  return null;
}

async function saveVolunteerContactDate(email) {
  const { data, error } = await supabase
    .from("hours")
    .update({ last_contacted_at: new Date().toISOString() })
    .eq("email", email)
    .select("email");

  if (error) throw new Error(error.message);
  if (!data?.length) throw new Error("No volunteer found with that email.");
}

// Drafts one email and returns its result. Never throws, so one failure
// cannot stop the rest of the batch.
async function processEmail(gmail, userId, email) {
  const to = email?.to;
  const problem = findProblem(email);
  if (problem) {
    return { to, success: false, error: problem };
  }

  const key = `${userId}:${to.toLowerCase()}`;
  let draftId = draftsAwaitingDate.get(key);

  // Skip this step if an earlier attempt already made the draft.
  if (!draftId) {
    try {
      const response = await gmail.users.drafts.create({
        userId: "me",
        requestBody: { message: { raw: buildRawMessage(email) } },
      });
      draftId = response.data.id;
    } catch (error) {
      console.error("Gmail draft failed:", error.message);
      return { to, success: false, error: "Gmail could not create this draft." };
    }
  }

  try {
    await saveVolunteerContactDate(to);
    draftsAwaitingDate.delete(key);
    return { to, success: true, draftId };
  } catch (error) {
    console.error(`Contact date failed for draft ${draftId}:`, error.message);
    draftsAwaitingDate.set(key, draftId);
    return {
      to,
      success: false,
      code: "DRAFT_DATE_SAVE_FAILED",
      draftId,
      error: "The draft was created, but the volunteer contact date could not be saved.",
    };
  }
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