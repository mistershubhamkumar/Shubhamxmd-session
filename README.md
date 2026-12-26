# Shubham Md Lite — Session Website

Ye website aapke Shubham Md Lite bot ke liye SESSION_ID banati hai.
Number daalo → pairing code → WhatsApp me daalo → SESSION_ID mil jayega.

## Render par deploy (free)

1. GitHub par naya repo banao, jaise `shubham-md-lite-session`.
   Usme ye files upload karo:
   - `server.js`
   - `package.json`
   - `public/index.html`

2. render.com → **New +** → **Web Service** → apna repo select karo.
   - **Runtime**: Node
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Instance Type**: Free
   - Environment variable (optional): `NODE_VERSION` = `20`

3. **Deploy** dabao. 2-3 minute me URL milega, jaise:
   `https://shubham-md-lite-session.onrender.com`

4. Website kholo → number daalo (country code ke saath, bina +) → pairing code aayega →
   WhatsApp → Linked devices → Link with phone number → code daalo →
   website par SESSION_ID aa jayega.

5. Bot ke `config.env` me (ya loader ki lines me) daalo:
   ```
   SESSION_API=https://shubham-md-lite-session.onrender.com
   SESSION_ID=<website wala id>
   ```

## API

- `POST /api/pair` — body `{ "number": "916260273863" }` → `{ pairId, code }`
- `GET /api/status/:pairId` → `{ status, code, sessionId, error }`
- `GET /json/:id/qwertyuiopop` → bot ke liye session JSON (`{ creds, keys }`)

## Dhyan rakho

- Render free service 15 min inactivity ke baad so jati hai; pehla request 30-60 second le sakta hai.
- Sessions `sessions.json` file me save hote hain — site restart/redeploy par wo file mit jati hai.
  Ek baar bot connect ho gaya to bot apne database me creds save kar leta hai, phir site ki zaroorat nahi.
- Pairing code maangne par WhatsApp ka rate limit lag sakta hai — bar-bar code mat maango.
