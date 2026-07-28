# Local Setup Instructions

## Prerequisites

- **Node.js** (v14+) - Download from https://nodejs.org/
- **Python** (v3.6+) - For running the HTTP server
- WCL OAuth credentials (see below)

## Step 1: Install Dependencies

```bash
cd c:\Users\PedroRainha\Documents\Projects\Ravenguard
npm install
```

## Step 2: Configure WCL OAuth

1. Go to https://www.warcraftlogs.com/api/clients/
2. Create a new API client with:
   - Name: "Ravenguard Logger"
   - Redirect URI: `http://localhost:3000/oauth/callback`
   - Check "Public Client"
3. Copy the Client ID

4. Edit `.env` file in the project root:
   ```
   WCL_CLIENT_ID=your-client-id-here
   WCL_CLIENT_SECRET=-
   ```

## Step 3: Run Backend Server (Terminal 1)

```bash
cd c:\Users\PedroRainha\Documents\Projects\Ravenguard
npm start
```

You should see: `Backend server running at http://localhost:3000`

## Step 4: Run Frontend Server (Terminal 2)

```bash
cd c:\Users\PedroRainha\Documents\Projects\Ravenguard
python -m http.server 8000
```

You should see: `Serving HTTP on 0.0.0.0 port 8000`

## Step 5: Open Logger

Open in your browser:
```
http://localhost:8000/logger/
```

## Usage

1. Click **"Authenticate with WCL"** button
2. Login with your Warcraft Logs account
3. Paste a WCL report code/URL (e.g., `h9gvTtkaqGp6YQLj`)
4. Click **"Fetch"** to analyze the report
5. Click a boss to expand and see pull details

## Troubleshooting

**Backend won't start:**
- Make sure port 3000 is not in use
- Check that Node.js is installed: `node --version`

**Frontend won't load:**
- Make sure port 8000 is not in use
- Check that Python is installed: `python --version`

**WCL authentication fails:**
- Verify the redirect URI in WCL matches `http://localhost:3000/oauth/callback`
- Clear browser cookies and try again

## File Structure

```
Ravenguard/
├── server.js           (Backend OAuth server)
├── .env               (WCL credentials - git ignored)
├── package.json       (Node dependencies)
├── logger/
│   ├── index.html    (Logger app)
│   └── assets/
│       ├── logger.js (Logger JavaScript)
│       ├── logger.css (Logger styling)
│       └── raids.js  (Raid/boss data)
└── index.html        (Main website)
```

## Notes

- The `.env` file is git-ignored and contains your WCL credentials
- Do NOT commit the `.env` file to git
- Only commit `package.json`, not `node_modules/`
