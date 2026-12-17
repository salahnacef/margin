# Margin

A private study notebook for short recall sessions, visual revision and focused certification quizzes. Built with Next.js, TypeScript, Better Auth, Drizzle and Postgres.

## Start studying

1. Open **Practice** and try the sample rounds. Reorder the topics with the up and down buttons. Pause at any point to resume later.
2. Open **My notebook** for browser-only storage, or sign in with Google when cloud access is configured. Sample changes stay in the current tab. Switch notebooks **before** importing personal material.
3. In **Library**, expand **Turn a transcript into a pack**. Copy the prompt into ChatGPT with your transcript or notes. Import the returned JSON, review the questions and select **Add to library**.
4. In **Revise**, select a lesson and tap any step to see the details. Hide labels to test yourself.
5. In **Practice**, mark only the details you missed. For scenarios, choose all applicable answers and optionally mark **I guessed**. A correct guess earns the point and schedules another review.
6. In **Missed**, retry a card or export your weak spots as CSV. Use **Library → Create follow-up practice** with the CSV in ChatGPT, then import the resulting pack. The full results CSV is available in Library.

The app never sends content to ChatGPT automatically. A CSV contains your study material and answers. Review it before sharing. Check generated questions against the original source.

## Vercel handoff

The Neon production database for this project already has the study and authentication tables. Keep the existing database when importing the repository. No migration or new Neon project is needed for this deployment.

1. Import the private GitHub repository into [Vercel](https://vercel.com/new). Use the repository root, Next.js preset, Node 24 and the default build settings. Choose a stable production domain. You can deploy a sample-only build first to obtain the domain.
2. Create a Web application client in [Google Auth Platform](https://console.cloud.google.com/auth/clients). Set up its audience and add your account as a test user if needed. Register these exact redirect URIs, replacing the example host with your production host.

   - `https://YOUR-DOMAIN/api/auth/callback/google`
   - `http://localhost:3000/api/auth/callback/google` for local tests

3. Enter the following **Production** environment variables in Vercel. Keep all values server-side. The names are listed in [.env.example](.env.example).

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Pooled connection string from the existing Neon project's Connect dialog or local `.env.local` |
| `BETTER_AUTH_URL` | Exact public origin, e.g. `https://YOUR-DOMAIN`, without a path |
| `BETTER_AUTH_SECRET` | Fresh random secret of at least 32 bytes, stored only in Vercel |
| `GOOGLE_CLIENT_ID` | Client ID for the Google web application |
| `GOOGLE_CLIENT_SECRET` | Its matching client secret |
| `OWNER_EMAIL` | Your exact verified Google account email |

Generate the production secret privately with a password manager or a cryptographically secure generator. Keep it separate from the local development secret. Avoid adding production credentials to previews. The unpooled URL is only required by local database tooling.

4. Redeploy after setting the variables. Open the production domain, sign in with the owner account and import [the RAG example](samples/rag.json). Pause after selecting an answer. Sign in on the phone and verify **Resume practice** shows the same selection. Check that a different Google account cannot open the private notebook.
5. If you already studied locally, first download **Library → Download backup** on the original device. Import that backup in your empty signed-in notebook. Restoring replaces the destination history and library.

When any required setting is missing, the app offers sample and browser-only notebooks. Cloud data stays inaccessible. Only the **Synced** indicator confirms that the signed-in notebook has no pending changes. Use one device at a time. If two devices edit the same revision, the second save is rejected. Download a backup before reloading if you want to keep those edits.

## Local development

Use Node 24 and npm. From the repository root run `npm ci`, then `npm run dev` and open [localhost](http://localhost:3000). No credentials are needed to try the sample. Browser-only data belongs to that browser and origin.

For cloud development, use an ignored `.env.local` with the variables above and `DATABASE_URL_UNPOOLED` for setup and testing. The local Neon CLI link is machine-specific. Preserve the values already written by Neon. On a fresh checkout, use the [Neon CLI](https://neon.com/docs/cli/install) to link the intended project. Use `npm run db:setup` only when provisioning or updating the schema. It applies Better Auth migrations and creates the study table if missing.

| Command | Check |
| --- | --- |
| `npm run check` | TypeScript |
| `npm test` | Pack validation, review scheduling, grading, authorization and exports |
| `npm run db:test` | Real Postgres round trip using a temporary table and rollback |
| `npm run build` | Next.js production build |
| `npm run e2e` | Playwright against the production build on port 3127, desktop and phone layouts |

The browser tests use locally installed Chrome by default. Alternatively install Chromium via Playwright and set `MARGIN_CHROMIUM=1`. The browser-only test is skipped when Google sign-in is configured.

## Study packs and scheduling

A pack contains one lesson. See [process](samples/rag.json), [architecture](samples/cache.json), [comparison](samples/aws.json) and [follow-up](samples/follow-up.json) examples. A concept map uses `"board": "map"` with optional links. [The validator](lib/pack.ts) defines the format. Keep the same IDs and original wording for existing cards and details. Add new questions with fresh IDs. Give new details their own cards. Imports are additive and duplicate files are rejected.

A mixed session targets six recall and scenario pairs and includes each selected topic. Two out of every three slots favor due material and the remaining slot favors unseen cards, subject to availability. Missed details, incorrect choices and guesses return after 24 hours. Successful independent recall advances through 3, 7, 14 and 30 days. Early retries can reinforce a detail without clearing a weakness. Quiz recognition alone does not advance recall.

This version stores a single versioned notebook per owner. The import preview caps the notebook near 3.9 MB to leave room for the sync request. Download periodic JSON backups. The CSV is for coaching and cannot restore a notebook. Sample certification questions are original practice exercises and scores are not an exam readiness prediction.
