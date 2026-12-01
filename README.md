# Hazri — voice wage passbook

**Live:** https://hazri-passbook.vercel.app (open in Chrome on Android or desktop)

A daily-wage worker speaks their day ("Aaj Wakad site, Sharma thekedar, 9 ghante, 700 roz, 200 mile").
Hazri reads it back in their language, saves it only after a spoken or tapped "haan", and keeps a
running "you are owed" balance. Hindi, Marathi, Bhojpuri and English: speak in any of them and Hazri
asks (in that language) whether to switch. No typing anywhere.

## Run

```bash
docker compose up --build      # http://localhost:3000, no keys or .env needed

# or without Docker:
npm install
npm run build && npm start      # http://localhost:3000
npm test                        # parser + balance tests (22)
node e2e.mjs                    # 30 browser checks with scripted speech; needs the server on :3456
```

Open in **Chrome or Edge** (desktop or Android). Speech uses the browser's Web Speech API, so no API keys are needed,
but it does need a network connection.

## Pages

| Path | What it is |
|---|---|
| `/` | Worker app: mic, read-back, passbook, "हिसाब सुनाओ" recap, PIN, first-run tutorial |
| `/c?t=…` | Contractor's one-tap confirm page, opened from the worker's WhatsApp message |
| `/record` | Dated, printable record (Print → Save as PDF). Marked "not a legal document" |
| `/test` | Hidden stress test: 10 samples (clean, site noise, Marathi mix, Bhojpuri, tricky numbers) + live mic test |

## Demo script

1. First visit shows a 3-card spoken tutorial. The demo passbook is seeded: Ramesh, Sharma thekedar, Wakad, ₹3,500 owed for 11 days.
2. Tap the yellow mic, say the sentence above. Hazri reads back "9 घंटे, 700 रुपये रोज़, 200 मिले, 500 बाकी। सही है?"
3. Say "nahi", then "mile 300". Only the changed part is read back. Say "haan".
4. Tap "हिसाब सुनाओ": "शर्मा ठेकेदार के … रुपये बाकी हैं, 11 दिन से।"
5. Tap a row, then "ठेकेदार से पक्का कराओ" to share via WhatsApp; open the link and tap "हाँ, सही है". The row gets a "पक्का" stamp.

## Pitch deck

[docs/Hazri-pitch-deck.pdf](docs/Hazri-pitch-deck.pdf) (source: `docs/pitch-deck.html`).

## English subtitles (for judges)

Every Hindi/Marathi/Bhojpuri label and spoken reply shows a small grey English meaning under it. They are there only so reviewers who don't read Devanagari can follow the demo. Turn them off with `GLOSS = false` in `src/components/gloss.tsx`.

## Limits (honest)

- Contractor replies are stored in a JSON file on the server (`/tmp` on Vercel, which resets on cold starts). Fine for a demo; use Vercel Blob or Postgres before real workers rely on it.
- Speech recognition needs a network connection in Chrome. Offline, the passbook, recap and record still work, but new entries wait for the network.
- Bhojpuri has no browser speech locale, so it listens and speaks through hi-IN with Bhojpuri wording.
- The mic visual is adapted from kokonutui's AI Voice (21st.dev, MIT).
