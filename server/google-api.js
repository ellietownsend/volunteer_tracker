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

router.get("/auth/google/status", requireAuth, async (req, res) => {
  const { found, error } = await refreshTokenExists(req.user.id);

  if (error) {
    console.error("Failed to check login status:", error);
    return res.status(500).json({ connected: false, error: "Status check failed" });
  }

  return res.json({ connected: found });
});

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

router.post("/draftemails", requireAuth, async (req, res) => {
  try {
    console.log("MAKING IT HEREEE")
    const { generatedEmails } = req.body;
    console.log("[draft diagnostics] server received generatedEmails:", generatedEmails);

    if (!Array.isArray(generatedEmails) || generatedEmails.length === 0) {
      return res.status(400).json({ error: "No emails provided" });
    }

    const gmail = await getGmailClient(req.user.id);
    const results = [];
    let contactDateSaveFailed = false;

    for (const email of generatedEmails) {
      const { to, subject, greeting, body, closing } = email;
      console.log("[draft diagnostics] processing email:", { to, subject, hasBody: Boolean(body) });

      if (!to || !subject || !body) {
        results.push({
          to,
          success: false,
          error: "Missing to, subject, or body",
        });
        continue;
      }

      const duplicateGuardKey = `${req.user.id}:${to.toLowerCase()}`;

      if (failedContactUpdates.has(duplicateGuardKey)) {
        results.push({
          to,
          success: false,
          code: "DRAFT_DATE_SAVE_FAILED",
          error: "Retry blocked to prevent a duplicate draft.",
        });

        contactDateSaveFailed = true;
        continue;
      }

      try {

        const rawMessage = [
          `To: ${to}`,
          `Subject: ${subject}`,
          "MIME-Version: 1.0",
          'Content-Type: text/plain; charset="UTF-8"',
          "Content-Transfer-Encoding: 8bit",
          "",
          [greeting || "", "", body, "", closing || ""].join("\r\n"),
        ].join("\r\n");

        // Create Gmail draft
        const response = await gmail.users.drafts.create({
          userId: "me",
          requestBody: {
            message: {
              raw: encodeMessage(rawMessage),
            },
          },
        });
        console.log("[draft diagnostics] Gmail draft created:", { to, draftId: response.data.id });

        // Save contact date only once, after draft creation
        try {
          await saveVolunteerContactDate(
            to,
            new Date().toISOString()
          );

          results.push({
            to,
            success: true,
            draftId: response.data.id,
          });
        } catch (error) {
          console.error(
            `Draft created but contact date failed for ${to}:`,
            error
          );

          failedContactUpdates.add(duplicateGuardKey);
          contactDateSaveFailed = true;

          results.push({
            to,
            success: false,
            code: "DRAFT_DATE_SAVE_FAILED",
            draftId: response.data.id,
            error:
              "The draft was created, but the volunteer contact date could not be saved.",
          });
        }
      } catch (error) {
        console.error(`Failed to process volunteer ${to}:`, error);

        results.push({
          to,
          success: false,
          error: error.message,
        });
      }
    }

    const successful = results.filter(
      (result) => result.success
    ).length;

    const summary = {
      total: results.length,
      successful,
      failed: results.length - successful,
    };
    console.log("[draft diagnostics] final draft results:", results);
    console.log("[draft diagnostics] final draft summary:", summary);

    if (contactDateSaveFailed) {
      return res.status(409).json({
        code: "DRAFT_DATE_SAVE_FAILED",
        status: "partial_success",
        summary,
        results,
      });
    }

    return res.json({
      status: "success",
      summary,
      results,
    });
  } catch (error) {
    console.error("Draft email process failed:", error);

    return res.status(500).json({
      error: error.message || "Failed to draft emails.",
    });
  }
});


export default router;