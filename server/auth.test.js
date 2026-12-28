import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";

// ---------------------------------------------------------------------------
// Fakes. vi.hoisted runs before the vi.mock calls below, which run before
// any imports, so the mocked modules can use these objects.
// ---------------------------------------------------------------------------

const fakes = vi.hoisted(() => {
  // Pretend database: uid -> refresh token
  const tokensTable = new Map();

  // Pretend Supabase Auth: only these tokens are valid
  const validTokens = {
    "token-alice": { id: "alice-id", email: "alice@example.com" },
    "token-bob": { id: "bob-id", email: "bob@example.com" },
  };

  const getUser = vi.fn(async (token) => {
    const user = validTokens[token];
    return user
      ? { data: { user }, error: null }
      : { data: { user: null }, error: { message: "invalid JWT" } };
  });

  // Records which uid every "tokens" query asked for
  const eqCalls = [];
  const volunteerTable = new Map();
  const upsert = vi.fn(async (row) => {
    tokensTable.set(row.uid, row.refresh_token);
    return { error: null };
  });

  const supabase = {
    auth: { getUser },
    from: (table) => {
      if (table === "volunteer") {
        return {
          select: () => ({
            eq: (_col, email) => ({
              maybeSingle: async () => ({
                data: volunteerTable.has(email)
                  ? { email, last_contacted_at: volunteerTable.get(email) }
                  : null,
                error: null,
              }),
            }),
          }),
          update: (row) => ({
            eq: (_col, email) => ({
              select: () => ({
                maybeSingle: async () => {
                  volunteerTable.set(email, row.last_contacted_at);
                  return { data: { email }, error: null };
                },
              }),
            }),
          }),
        };
      }

      return {
        upsert,
        select: () => ({
          eq: (col, value) => {
            eqCalls.push(value);
            return {
              maybeSingle: async () => {
                const token = tokensTable.get(value);
                return { data: token ? { refresh_token: token } : null, error: null };
              },
            };
          },
        }),
      };
    },
  };

  // Pretend Google: records which refresh token each Gmail client was built with
  const credentialsUsed = [];
  const draftsCreate = vi.fn(async () => ({ data: { id: "draft-123" } }));
  class OAuth2 {
    generateAuthUrl({ state }) {
      return `https://accounts.google.com/o/oauth2/auth?state=${state}`;
    }
    async getToken(code) {
      return { tokens: { refresh_token: `refresh-for-${code}` } };
    }
    setCredentials(creds) {
      credentialsUsed.push(creds.refresh_token);
    }
  }
  const google = {
    auth: { OAuth2 },
    gmail: () => ({ users: { drafts: { create: draftsCreate } } }),
  };

  return { tokensTable, volunteerTable, getUser, eqCalls, upsert, supabase, google, credentialsUsed, draftsCreate };
});

vi.mock("./supabase-client.js", () => ({ default: fakes.supabase }));
vi.mock("googleapis", () => ({ google: fakes.google }));

const { requireAuth } = await import("./auth-middleware.js");
const { createApp } = await import("./app.js");
const { stateStore, canVolunteerBeContacted } = await import("./google-api.js");

const app = createApp();
const sampleEmail = { to: "vol@example.com", subject: "Hi", greeting: "Dear Vol,", body: "Thanks.", closing: "Best" };

beforeEach(() => {
  fakes.tokensTable.clear();
  fakes.tokensTable.set("alice-id", "alice-refresh-token");
  fakes.tokensTable.set("bob-id", "bob-refresh-token");
  fakes.eqCalls.length = 0;
  fakes.credentialsUsed.length = 0;
  stateStore.clear();
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

// ---------------------------------------------------------------------------
// 1. Unit tests: the middleware by itself, with fake req/res/next
// ---------------------------------------------------------------------------
describe("requireAuth middleware", () => {
  function fakeRes() {
    const res = {};
    res.status = vi.fn(() => res);
    res.json = vi.fn(() => res);
    return res;
  }

  it("rejects a request with no Authorization header", async () => {
    const req = { headers: {} };
    const res = fakeRes();
    const next = vi.fn();

    await requireAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
    expect(fakes.getUser).not.toHaveBeenCalled(); // never bothers Supabase
  });

  it("rejects a header that is not 'Bearer <token>'", async () => {
    const req = { headers: { authorization: "token-alice" } };
    const res = fakeRes();
    const next = vi.fn();

    await requireAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects a token Supabase says is invalid", async () => {
    const req = { headers: { authorization: "Bearer forged-token" } };
    const res = fakeRes();
    const next = vi.fn();

    await requireAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("attaches the verified user and calls next() for a valid token", async () => {
    const req = { headers: { authorization: "Bearer token-alice" } };
    const res = fakeRes();
    const next = vi.fn();

    await requireAuth(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(req.user.id).toBe("alice-id");
    expect(res.status).not.toHaveBeenCalled();
  });

  it("returns 500 (not 401) when Supabase itself is unreachable", async () => {
    fakes.getUser.mockRejectedValueOnce(new Error("network down"));
    const req = { headers: { authorization: "Bearer token-alice" } };
    const res = fakeRes();
    const next = vi.fn();

    await requireAuth(req, res, next);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(next).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// 2. Integration tests: real Express app, real HTTP requests via supertest
// ---------------------------------------------------------------------------
describe("protected routes", () => {
  it.each([
    ["get", "/auth/google/status"],
    ["post", "/auth/google/start"],
    ["post", "/draftemails"],
  ])("%s %s returns 401 without a token", async (method, path) => {
    const res = await request(app)[method](path);
    expect(res.status).toBe(401);
  });

  it("status checks the token owner's row, ignoring ?uuid=", async () => {
    const res = await request(app)
      .get("/auth/google/status?uuid=bob-id")
      .set("Authorization", "Bearer token-alice");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ connected: true });
    expect(fakes.eqCalls).toEqual(["alice-id"]); // never looked up bob
  });
});

describe("the original attack: impersonating another user", () => {
  it("drafts go to the token owner's Gmail even if the body names a victim", async () => {
    const res = await request(app)
      .post("/draftemails")
      .set("Authorization", "Bearer token-alice")
      .send({ uuid: "bob-id", generatedEmails: [sampleEmail] }); // attacker puts Bob's id

    expect(res.status).toBe(200);
    expect(res.body.summary).toEqual({ total: 1, successful: 1, failed: 0 });

    // The Gmail client was built with ALICE's refresh token, never Bob's
    expect(fakes.credentialsUsed).toEqual(["alice-refresh-token"]);
    expect(fakes.credentialsUsed).not.toContain("bob-refresh-token");
  });

  it("a forged token can't create drafts at all", async () => {
    const res = await request(app)
      .post("/draftemails")
      .set("Authorization", "Bearer forged-token")
      .send({ uuid: "bob-id", generatedEmails: [sampleEmail] });

    expect(res.status).toBe(401);
    expect(fakes.draftsCreate).not.toHaveBeenCalled();
  });
});

describe("OAuth flow", () => {
  it("binds the state to the verified user and stores the token under that user", async () => {
    // Step 1: start the flow as Alice
    const start = await request(app)
      .post("/auth/google/start")
      .set("Authorization", "Bearer token-alice");

    expect(start.status).toBe(200);
    const state = new URL(start.body.url).searchParams.get("state");
    expect(state).toMatch(/^[0-9a-f]{64}$/); // 32 random bytes as hex
    expect(stateStore.get(state)).toBe("alice-id");

    // Step 2: Google redirects back (no Authorization header, like a real browser)
    const cb = await request(app).get(`/api/auth/google/callback?code=abc&state=${state}`);

    expect(cb.status).toBe(302);
    expect(fakes.upsert).toHaveBeenCalledWith(
      { uid: "alice-id", refresh_token: "refresh-for-abc" },
      { onConflict: "uid" }
    );
  });

  it("rejects a callback with a state the server never issued", async () => {
    const res = await request(app).get("/auth/google/callback?code=abc&state=made-up");
    expect(res.status).toBe(400);
    expect(fakes.upsert).not.toHaveBeenCalled();
  });

  it("a state can only be used once (no replay)", async () => {
    const start = await request(app)
      .post("/auth/google/start")
      .set("Authorization", "Bearer token-alice");
    const state = new URL(start.body.url).searchParams.get("state");

    const first = await request(app).get(`/auth/google/callback?code=abc&state=${state}`);
    const replay = await request(app).get(`/auth/google/callback?code=xyz&state=${state}`);

    expect(first.status).toBe(302);
    expect(replay.status).toBe(400);
  });
});