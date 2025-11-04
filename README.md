# IG Wingman (Instagram DM AI Assistant)

This is a deploy-ready Instagram DM assistant that replies in your style and supports quick controls.

## Features
- Webhook verification for Instagram Webhooks
- Receives DMs and replies via Messenger Send API for Instagram
- Tone controls: `tone: playful|casual|confident`
- Pause/Resume: `pause` / `resume`
- OpenAI-powered responses with short, respectful outputs

## Setup

### 1) Meta / Instagram
- Switch your IG to **Professional** and link to a **Facebook Page**.
- In **developers.facebook.com** create an app; add **Instagram** + **Webhooks**.
- Subscribe to Instagram messages and set your **Callback URL** -> `https://YOUR_HOST/webhook`
- Generate a **Page Access Token** for the Page linked to your IG.

### 2) Local test
```bash
npm install
cp .env.example .env  # fill values
node server.js
# in another terminal, expose:
ngrok http 3000  # use the https URL in your Meta Webhook settings
```

### 3) Railway deployment
- Create a new Railway project → Deploy from ZIP or Git.
- Add Environment Variables:
  - `VERIFY_TOKEN`
  - `PAGE_ID`
  - `PAGE_ACCESS_TOKEN`
  - `OPENAI_API_KEY`
- After deploy, set **Webhook Callback URL** to `https://YOUR_RAILWAY_URL/webhook`.

### 4) Test
- DM your IG from another account.
- Try: `tone: playful`, `pause`, `resume`.

## Notes
- Respect Meta messaging windows; production use may require App Review for specific tags.
- For longer memory, replace the in-memory Map with Redis.
