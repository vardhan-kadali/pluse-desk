# PulseDesk ⚡

PulseDesk is an AI-powered customer care and sales bot developed for hackathons. It tracks client **keystroke dynamics** (typing speed, variance, backspace ratio, and pauses before sending) and fuses them with message sentiment analysis in real-time to compute a **frustration & trust pulse** score (0–100). The bot dynamically adapts its support/sales response strategy based on this live pulse score.

## Features & Technology Stack

- **Frontend**: React (Vite) + Plain CSS (harmonies, glassmorphism, responsive dual split panels).
- **Backend**: Vercel Serverless Functions (Node.js) in the same project directory.
- **LLM APIs**:
  - **Google Gemini API** (Free Tier: `gemini-2.5-flash`) for lightweight, real-time sentiment, intent, and urgency classification.
  - **Groq API** (Free Tier: `llama-3.3-70b-versatile`) for ultra-fast, context-sensitive customer care answers using adaptive prompts.
- **Database**: Supabase Free Tier (PostgreSQL) for secure conversation logging, biometrics history, and outcomes.
- **Data Visualization**: Recharts for monitoring save-rate KPIs, outcome breakdowns, and live pulse timeline graphs.

---

## File Structure

```text
pluse desk/
├── api/
│   ├── chat.js                 # LLM responder, biometrics logger & strategy decision engine
│   ├── log-outcome.js          # Updates conversation status (resolved, escalated, purchased, etc.)
│   ├── analytics.js            # Serves metrics/timeline logs (supports automatic mock offline fallback)
│   ├── seed.js                 # Seeds Supabase with ready-to-demo historical conversations
│   └── lib/
│       └── supabase.js         # Supabase Node.js SDK connector
├── src/
│   ├── components/
│   │   ├── ChatWidget.jsx      # Keystroke logger client, messaging box & persona keyboard simulator
│   │   ├── Dashboard.jsx       # Chart panels & KPI dashboard for administrators
│   │   └── KeystrokeVisualizer.jsx # Real-time telemetry feed of typing signals and formula penalties
│   ├── utils/
│   │   └── pulse.js            # Client-side mirror of the pulse fusion calculation (for instant UI feedback)
│   ├── App.jsx                 # App root with view toggles (Dual Monitor, Chat Focused, Analytics Focused)
│   ├── index.css               # Premium design system (dark mode, animations, custom scrollbars)
│   └── main.jsx                # Vite mounting entry point
├── .env.example                # Config placeholders for Supabase, Groq, and Gemini
├── vercel.json                 # Vercel serverless redirect configuration
└── package.json                # Project dependencies
```

---

## Get Started in 5 Minutes

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Setup Environment**:
   - Copy `.env.example` to `.env`.
   - Get a free Groq API key from [Groq Console](https://console.groq.com/keys).
   - Get a free Gemini API key from [Google AI Studio](https://aistudio.google.com/).
   - Set up a free Supabase database, run the tables creation SQL query (see `walkthrough.md` for details), and paste the API keys and URLs into `.env`.
3. **Run local dev server**:
   If using Vercel CLI (recommended for testing backend serverless functions):
   ```bash
   npm install -g vercel
   vercel dev
   ```
   Or run the Vite frontend alone (backend calls will auto-mock if the server is offline):
   ```bash
   npm run dev
   ```

---

## Demo Script for Judges

To showcase the live biometric pulse scoring, use the **Quick-Type Simulator** buttons:
1. **Calm Carl**: Types a polite question. The telemetry panel stays green (10/100 frustration). The bot responds in a friendly, neutral help tone.
2. **Angry Arnold**: Types a double charge complaint. The simulator makes fast, frantic errors, hits backspace frequently, and uses all caps. The gauges spike into the red (92/100 frustration) *as it types*. Upon sending, the bot shifts into a **Direct Escalation** posture, apologizing and launching a supervisor transfer alert.
3. **Impatient Iris**: Types a complaint about upgrade pricing. The frustration meter registers ~68/100. Because intent is "cancel/billing" and frustration is elevated, the bot triggers a **Sales Incentive** intervention, offering coupon **PULSE20** in a beautiful call-out banner.
4. **Command Dashboard**: Click the **Analytics Hub** tab to view the live charts showing intervention save rates, user outcome counts, and rolling biometrics timeline graphs updating in real-time.

*For complete step-by-step setup guides, open the [Walkthrough Artifact](./walkthrough.md) in your workspace.*
