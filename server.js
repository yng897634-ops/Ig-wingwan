import express from "express";
import fetch from "node-fetch";

const app = express();
app.use(express.json());

// ====== ENV ======
const VERIFY_TOKEN = process.env.VERIFY_TOKEN;            // any random string
const PAGE_ID = process.env.PAGE_ID;                      // Facebook Page ID linked to your IG
const PAGE_ACCESS_TOKEN = process.env.PAGE_ACCESS_TOKEN;  // Page access token
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

// ====== tiny memory (swap for Redis in prod) ======
const memory = new Map(); // key: igUserId -> [{role, content, t}...]

// ====== 1) Webhook verification ======
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];
  if (mode === "subscribe" && token === VERIFY_TOKEN) return res.status(200).send(challenge);
  return res.sendStatus(403);
});

// ====== 2) Receive messages & reply ======
app.post("/webhook", async (req, res) => {
  try {
    const entries = req.body.entry || [];
    for (const entry of entries) {
      const changes = entry.changes || [];
      for (const change of changes) {
        const value = change.value || {};
        const messaging = value.messaging || [];
        for (const evt of messaging) {
          if (!evt.message || !evt.sender?.id) continue;

          const igUserId = evt.sender.id;
          const msgText = evt.message.text?.trim() || "";

          // controls
          if (/^pause$/i.test(msgText)) {
            await sendText(igUserId, "⏸️ Paused. I’ll let you handle it. Say 'resume' when ready.");
            continue;
          }
          if (/^resume$/i.test(msgText)) {
            await sendText(igUserId, "▶️ Resumed. I’ve got your back again.");
            continue;
          }

          // choose tone if provided
          const toneMatch = msgText.match(/^tone:\s*(playful|casual|confident)/i);
          const tone = toneMatch ? toneMatch[1].toLowerCase() : null;

          // store last few turns (cap 12 msgs)
          const history = memory.get(igUserId) || [];
          history.push({ role: "user", content: msgText, t: Date.now() });
          while (history.length > 12) history.shift();
          memory.set(igUserId, history);

          const reply = await craftReply(history, { tone });
          await sendText(igUserId, reply);
        }
      }
    }
    res.sendStatus(200);
  } catch (e) {
    console.error(e);
    res.sendStatus(500);
  }
});

// ====== OpenAI helper ======
async function craftReply(history, { tone }) {
  const system = [
    "You are an Instagram DM wingman for the account owner.",
    "Goals: be charming, respectful, natural; keep replies short (1–2 sentences).",
    "Never overpromise or be explicit. Avoid love-bombing. No personal data collection.",
    "If she asks for details you can't know, say you'll check and prompt the owner to answer.",
    "If conversation becomes serious, suggest handing off with the word 'agent'.",
    "Emojis: 0–2 max. Keep punctuation clean.",
    `Default tone: ${tone || "playful-but-polite"}.`
  ].join("\n");

  const msgs = [
    { role: "system", content: system },
    ...history.slice(-6).map(h => ({ role: "user", content: h.content }))
  ];

  const r = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: msgs,
      temperature: 0.8,
      max_tokens: 120
    })
  });
  const data = await r.json();
  const text = data.choices?.[0]?.message?.content?.trim() || "Got you 🙂";
  // post-filter: keep it short
  return text.split("\n").slice(0, 3).join(" ").slice(0, 280);
}

// ====== Send API helper ======
async function sendText(igUserId, text) {
  const url = `https://graph.facebook.com/v19.0/${PAGE_ID}/messages?access_token=${encodeURIComponent(PAGE_ACCESS_TOKEN)}`;
  const payload = {
    recipient: { id: igUserId },
    message: { text },
    messaging_type: "RESPONSE"
  };
  const resp = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  if (!resp.ok) {
    const x = await resp.text();
    console.error("Send error:", resp.status, x);
  }
}

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`IG wingman live on :${port}`));
