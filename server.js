const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());

const WCL_CLIENT_ID = process.env.WCL_CLIENT_ID;
const WCL_CLIENT_SECRET = process.env.WCL_CLIENT_SECRET;
const WCL_REDIRECT_URI = "http://localhost:3000/oauth/callback";
const WCL_OAUTH_TOKEN = "https://www.warcraftlogs.com/oauth/token";

// Store tokens in memory (in production, use a database)
const tokens = {};

// Generate PKCE challenge
function generatePKCE() {
  const crypto = require("crypto");
  const verifier = crypto
    .randomBytes(32)
    .toString("base64url")
    .replace(/[^a-zA-Z0-9_-]/g, "");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

// Start OAuth flow - redirect user to WCL
app.get("/api/wcl/auth", (req, res) => {
  const state = Math.random().toString(36).slice(2);
  const pkce = generatePKCE();
  tokens[state] = { created: Date.now(), verifier: pkce.verifier };

  const params = new URLSearchParams({
    client_id: WCL_CLIENT_ID,
    redirect_uri: WCL_REDIRECT_URI,
    response_type: "code",
    state: state,
    code_challenge: pkce.challenge,
    code_challenge_method: "S256",
  });

  res.json({
    authUrl: `https://www.warcraftlogs.com/oauth/authorize?${params.toString()}`,
  });
});

// OAuth callback - exchange code for token
app.get("/oauth/callback", async (req, res) => {
  const { code, state } = req.query;

  if (!code || !state || !tokens[state]) {
    return res.status(400).send("Invalid state or code");
  }

  try {
    const verifier = tokens[state].verifier;
    const response = await fetch(WCL_OAUTH_TOKEN, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: WCL_CLIENT_ID,
        client_secret: WCL_CLIENT_SECRET,
        code: code,
        redirect_uri: WCL_REDIRECT_URI,
        code_verifier: verifier,
      }),
    });

    const data = await response.json();

    if (data.access_token) {
      tokens[state].accessToken = data.access_token;
      // Redirect back to frontend with success
      res.redirect(
        `http://localhost:8000/logger/index.html?token=${encodeURIComponent(data.access_token)}`
      );
    } else {
      res.status(400).send(`Auth failed: ${data.error_description}`);
    }
  } catch (err) {
    res.status(500).send(`Error: ${err.message}`);
  }
});

// Get current token (for testing)
app.get("/api/wcl/token", (req, res) => {
  const state = Object.keys(tokens).find((s) => tokens[s].accessToken);
  if (state && tokens[state].accessToken) {
    res.json({ accessToken: tokens[state].accessToken });
  } else {
    res.status(401).json({ error: "Not authenticated" });
  }
});

app.listen(PORT, () => {
  console.log(`Backend server running at http://localhost:${PORT}`);
  console.log(`Make sure WCL_CLIENT_ID and WCL_CLIENT_SECRET are in .env`);
});
