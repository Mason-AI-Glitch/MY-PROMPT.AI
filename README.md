# TCREI Prompt Coach (MVP)

A chat-based web app: **an AI coach that teaches you how to prompt properly**, enforcing the TCREI framework step-by-step:

**Task → Context → Reference → Evaluate → Iterate**

## Setup

1) Install dependencies:

```bash
npm install
```

2) Add your Gemini API key:

- Copy `.env.local.example` to `.env.local`
- Set `GEMINI_API_KEY`

3) Run the dev server:

```bash
npm run dev
```

Then open `http://localhost:3000`.

## How it works (high level)

- The UI starts with the required opening message and **begins at Task**.
- The server enforces step progression with deterministic gating logic in `lib/tcrei/gating.ts`.
- Coach responses come from Gemini via `app/api/coach/route.ts`, and are required to return strict JSON (with safe parsing/fallback).
- When the session is ready, you can press **Finalize** to produce:
  - ✅ Final Prompt (copyable)
  - 🧠 Why it works
  - 🔁 How to reuse TCREI

## Key paths

- UI: `app/page.tsx`, `components/Chat.tsx`, `components/StepIndicator.tsx`, `components/FinalOutput.tsx`
- Core logic: `lib/tcrei/types.ts`, `lib/tcrei/gating.ts`, `lib/tcrei/systemPrompt.ts`, `lib/tcrei/parse.ts`
- API: `app/api/coach/route.ts`

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
