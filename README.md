# Margin

A private study notebook for short recall sessions, visual revision and focused certification quizzes. Built with Next.js, TypeScript, Better Auth, Drizzle and Postgres.

## AWS Certified AI Practitioner

1. Save [the complete AIF-C01 JSON](certifications/AWS-AI-Practitioner.json). Open **My notebook → Library → Import JSON**. Check the preview, choose **Add to library**, then **Import certification**. Use **Download backup** first if you already have study history.
2. Open **Practice → AWS**. Expand a category to see individual subjects. A new notebook starts with the first subject selected. The square beside AWS toggles the entire topic. Choose only the material you want. Margin never tracks video completion.
3. For an even mix, enter a category total. It is shared among selected subjects, or all subjects if none are checked. Small pools give their unused places to others. For exact counts, edit the individual rows. Each new selection starts at five or the available number if smaller. Blank means zero. Counts, open rows and mode persist.
4. **Focused quiz** asks only scenarios. **Mixed practice** adds one recall prompt per distinct card. Only submitting an answer counts it as seen. Within each subject, random ties are broken within four groups in order of priority — new or due, wrong, correct guesses, confident answers. Two consecutive confident correct answers in different sessions establish mastery. After two other completed sessions in the same category without that question, it joins the new pool. A later mistake or guess resets the streak.
5. In **Library**, download **Complete certification JSON** plus either **Performance CSV** (every submission) or **Weaknesses CSV** (unresolved wrong answers, guesses and missed recall details). Use **Expand a certification** in ChatGPT. Only additions are imported. IDs with changed content are reported and skipped. Omitted material stays. A notebook backup separately contains private progress, drafts and settings.

Edition 1 covers 41 subjects with 82 paired recall cards and 179 original scenarios. The [course index](certifications/course-map.md) maps the 206 supplied timestamps. [AWS objectives](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01.html) guide coverage. [AWS preparation resources](https://aws.amazon.com/certification/certified-ai-practitioner/), [a practice sampler](https://portal.tutorialsdojo.com/courses/free-aws-certified-ai-practitioner-practice-exams-aif-c01-sampler/), [community feedback](https://www.reddit.com/r/AWSCertifications/comments/1xeo1ws/passed_my_ai_practitioner_certification/) and [an independent study account](https://dev.to/khoahd7621/how-i-passed-aws-certified-ai-practitioner-aif-c01-22d1) informed the practice format. Personal reports cannot predict exam frequency. Check the linked AWS references after answering. These exercises do not reproduce live exam questions or simulate exam scoring.

## Single lessons and sample sessions

1. Open **Practice** and try the sample rounds. Reorder the topics with the up and down buttons. Pause at any point to resume later.
2. Open **My notebook** for browser-only storage, or sign in with Google when cloud access is configured. Sample changes stay in the current tab. Switch notebooks **before** importing personal material.
3. In **Library**, expand **Turn a transcript into a pack**. Copy the prompt into ChatGPT with your transcript or notes. Import the returned JSON, review the questions and select **Add to library**.
4. In **Revise**, select a lesson and tap any step to see the details. Hide labels to test yourself.
5. In **Practice**, mark only the details you missed. For scenarios, choose all applicable answers and optionally mark **I guessed**. A correct guess earns the point and schedules another review.
6. In **Missed**, retry a card or export your weak spots as CSV. Use **Library → Create follow-up practice** with the CSV in ChatGPT, then import the resulting pack. The full results CSV is available in Library.

The app never sends content to ChatGPT automatically. A CSV contains your study material and answers. Review it before sharing. Check generated questions against the original source.

## Vercel handoff

The linked Neon project has the additional tables from [notebook.sql](scripts/notebook.sql). For another existing Margin database run `node --env-file=.env.local scripts/migrate.mjs` before deploying. For a new database run `npm run db:setup`. Keep credentials outside Git.

1. Import the private GitHub repository into [Vercel](https://vercel.com/new). Use the repository root, Next.js preset, Node 24 and the default build settings. Choose a stable production domain. You can deploy a sample-only build first to obtain the domain.
2. Create a Web application client in [Google Auth Platform](https://console.cloud.google.com/auth/clients). Set up its audience and add your account as a test user if needed. Register these exact redirect URIs, replacing the example host with your production host.

   - `https://YOUR-DOMAIN/api/auth/callback/google`
   - `http://localhost:3000/api/auth/callback/google` for local tests

3. Enter the following **Production** environment variables in Vercel. Keep all values server-side. The names are listed in [.env.example](.env.example).

| Variable               | Value                                                                                          |
| ---------------------- | ---------------------------------------------------------------------------------------------- |
| `DATABASE_URL`         | Pooled connection string from the existing Neon project's Connect dialog or local `.env.local` |
| `BETTER_AUTH_URL`      | Exact public origin, e.g. `https://YOUR-DOMAIN`, without a path                                |
| `BETTER_AUTH_SECRET`   | Fresh random secret of at least 32 bytes, stored only in Vercel                                |
| `GOOGLE_CLIENT_ID`     | Client ID for the Google web application                                                       |
| `GOOGLE_CLIENT_SECRET` | Its matching client secret                                                                     |
| `OWNER_EMAIL`          | Your exact verified Google account email                                                       |

Generate the production secret privately with a password manager or a cryptographically secure generator. Keep it separate from the local development secret. Avoid adding production credentials to previews. The unpooled URL is only required by local database tooling.

4. Redeploy after setting the variables. Open the production domain, sign in with the owner account and import [the RAG example](samples/rag.json). Pause after selecting an answer. Sign in on the phone and verify **Resume practice** shows the same selection. Check that a different Google account cannot open the private notebook.
5. If you already studied locally, first download **Library → Download backup** on the original device. Import that backup in your empty signed-in notebook. Restoring replaces the destination history and library.

When any required setting is missing, the app offers sample and browser-only notebooks. Cloud data stays inaccessible. Only the **Synced** indicator confirms that the signed-in notebook has no pending changes. Use one device at a time. If two devices edit the same revision, the second save is rejected. Download a backup before reloading if you want to keep those edits.

## Local development

Use Node 24 and npm. From the repository root run `npm ci`, then `npm run dev` and open [localhost](http://localhost:3000). No credentials are needed to try the sample. Browser-only data belongs to that browser and origin.

For cloud development, use an ignored `.env.local` with the variables above and `DATABASE_URL_UNPOOLED` for setup and testing. The local Neon CLI link is machine-specific. Preserve the values already written by Neon. On a fresh checkout, use the [Neon CLI](https://neon.com/docs/cli/install) to link the intended project. Use `npm run db:setup` only when provisioning or updating the schema. It applies Better Auth migrations and creates the study table if missing.

| Command           | Check                                                                           |
| ----------------- | ------------------------------------------------------------------------------- |
| `npm run check`   | TypeScript                                                                      |
| `npm test`        | Pack validation, review scheduling, grading, authorization and exports          |
| `npm run db:test` | Real Postgres round trip using a temporary table and rollback                   |
| `npm run build`   | Next.js production build                                                        |
| `npm run e2e`     | Playwright against the production build on port 3127, desktop and phone layouts |

The browser tests use locally installed Chrome by default. Alternatively install Chromium via Playwright and set `MARGIN_CHROMIUM=1`. The browser-only test is skipped when Google sign-in is configured.

## Study packs and scheduling

A pack contains one lesson. See [process](samples/rag.json), [architecture](samples/cache.json), [comparison](samples/aws.json) and [follow-up](samples/follow-up.json) examples. A concept map uses `"board": "map"` with optional links. [The validator](lib/pack.ts) defines the format. Keep the same IDs and original wording for existing cards and details. Add new questions with fresh IDs. Give new details their own cards. Imports are additive and duplicate files are rejected.

A mixed session targets six recall and scenario pairs and includes each selected topic. Two out of every three slots favor due material and the remaining slot favors unseen cards, subject to availability. Missed details, incorrect choices and guesses return after 24 hours. Successful independent recall advances through 3, 7, 14 and 30 days. Early retries can reinforce a detail without clearing a weakness. Quiz recognition alone does not advance recall.

## Storage, migration and recovery

The browser notebook copies the old `margin-local-1` value to IndexedDB on first open. It preserves the original. The cloud notebook reads the old `margin_study` row until the first successful save to `margin_notebooks` and `margin_entries`. Large updates are staged in chunks in `margin_uploads` and verified before publishing. Answer saves send settings and new attempts without the lesson bank. A concurrent save with a stale revision is rejected. Legacy answers retain results without inventing session counts.

To recover current progress, export a private backup and restore through **Library → Import JSON → Restore backup** in the current app. This explicitly replaces the current notebook. For a deployment rollback, pause writes, keep a current backup and redeploy the previous app against the untouched old table or browser value. This shows only pre-migration progress. Preserve the new tables and IndexedDB for forward recovery. Avoid editing both versions. Older clients cannot read the new backup format. Browser storage still depends on available space. Download regular backups.
