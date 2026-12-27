# Margin

A private study notebook for quizzes and visual revision. Choose **Continue with Google**, enter your name once and use the same Google account on every device. Margin uses managed Neon Auth.

## Keep your existing work

1. On the original device, open the exact site and browser profile you studied in. Save **Library → Download backup** before switching deployments. If a previous sample tab is still open, download its backup before closing it. The sample was temporary.
2. On first sign-in, check the destination email. Choose **Use this browser’s notebook** if offered, **Restore a backup** for a private Margin backup, or **Start fresh**. A copy requires confirmation and an empty account. The original stays in browser storage. A different hostname, port or browser cannot read that copy directly.
3. For lesson or certification JSON, start fresh and use **Import JSON**. The first upload screen also has **View required format** with a prompt you can copy into ChatGPT. CSV files are reports. Only a notebook backup carries your full history and draft answers.
4. Changes save automatically. **Sign out** becomes available when the save finishes. Newer data loads when you return to the tab. If another device saved first, download a backup of your unsaved changes before reloading. Later, **Library → Import JSON → Restore backup** explicitly replaces the whole notebook after confirmation. Save a separate backup before replacing anything.

## Study

Choose topics under **Practice**, expand categories and adjust the question counts. Start the quiz, select your answers and choose **Check answer**, or use **Skip** to record an incorrect answer and reveal the explanation. Review the explanation after each answer. Pause to resume later. In **Revise**, select a lesson and tap a diagram step to read its explanation. Hide labels to test yourself.

For individual lessons, use the prompt on the first upload screen or the [follow-up prompts](study-prompts.md). Check generated questions against your source. Keep IDs stable when requesting additions. Review private reports before sharing them with ChatGPT. Margin never sends them automatically.

## AWS Certified AI Practitioner

1. Save [the complete AIF-C01 JSON](certifications/AWS-AI-Practitioner.json). Use **Import JSON**, check the preview and choose **Add to library → Import certification**.
2. Open **Practice → AWS**. Expand a category to see individual subjects. A new notebook starts with the first subject selected. The square beside AWS toggles the entire topic. Choose only the material you want. Margin never tracks video completion.
3. For an even mix, enter a category total. It is shared among selected subjects, or all subjects if none are checked. Small pools give their unused places to others. For exact counts, edit the individual rows. Each new selection starts at five or the available number if smaller. Blank means zero. Counts and open rows persist.
4. Checking an answer or skipping counts as a submission. New or due questions come first, then incorrect answers (including skips), then earlier correct guesses from older notebooks and finally correct answers. Two consecutive correct answers in different sessions establish mastery. After two other completed sessions in the same category without that question, it joins the new pool. A mistake or skip resets the streak.
5. In **Library**, download **Complete certification JSON** plus either **Performance CSV** (every submission) or **Weaknesses CSV** (unresolved mistakes, skips and earlier weak attempts). Use [Expand a certification](study-prompts.md#expand-a-certification) in ChatGPT. Only additions are imported. IDs with changed content are reported and skipped. Omitted material stays. A notebook backup separately contains private progress, drafts and settings.

Edition 1 covers 41 subjects with 82 paired recall cards and 179 original scenarios. The [course index](certifications/course-map.md) maps the 206 supplied timestamps. [AWS objectives](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01.html) guide coverage. [AWS preparation resources](https://aws.amazon.com/certification/certified-ai-practitioner/), [a practice sampler](https://portal.tutorialsdojo.com/courses/free-aws-certified-ai-practitioner-practice-exams-aif-c01-sampler/), [community feedback](https://www.reddit.com/r/AWSCertifications/comments/1xeo1ws/passed_my_ai_practitioner_certification/) and [an independent study account](https://dev.to/khoahd7621/how-i-passed-aws-certified-ai-practitioner-aif-c01-22d1) informed the practice format. Personal reports cannot predict exam frequency. Check the linked AWS references after answering. These exercises do not reproduce live exam questions or simulate exam scoring.

## Configure Neon Auth and Vercel

1. In the [Neon Console](https://console.neon.tech), choose your production branch, then **Settings → Auth**. Enable Google as the only OAuth provider, disable email and password authentication and add your Vercel production origin under trusted domains. For Margin the origin is `https://margin-mu-flax.vercel.app`.
2. Use shared Google keys only for development. For production, go to **OAuth providers → Google → Configure** and copy the callback URL. It has the form `<NEON_AUTH_BASE_URL>/callback/google`. In [Google Cloud](https://console.cloud.google.com/auth/clients), create a web application client with this exact authorized redirect URI. Enter the client ID and secret in Neon. Configure the Google audience and publishing status for the intended users. See [Neon's Google OAuth guide](https://neon.com/docs/auth/guides/setup-oauth) and [production checklist](https://neon.com/docs/auth/production-checklist).
3. In **Vercel → Project → Settings → Environment Variables** set these four server-side variables for Production. Redeploy after any changes.

| Variable                  | Value                                                                                                                                          |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`            | Neon production pooled Postgres connection string                                                                                              |
| `BETTER_AUTH_URL`         | Exact public site origin without a trailing slash. Margin uses `https://margin-mu-flax.vercel.app`. This is the app's origin check for writes. |
| `NEON_AUTH_BASE_URL`      | Full production branch Auth URL including the database and auth path, as pulled by `neon deploy`                                               |
| `NEON_AUTH_COOKIE_SECRET` | Unique private secret generated for this deployment, for example with `openssl rand -base64 32`                                                |

Google credentials stay in Neon. Margin no longer uses `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID` or `GOOGLE_CLIENT_SECRET`. Keep secrets out of Git and chat.

## Development and verification

Use Node 24, run `npm ci` and configure [.env.local](.env.example) with a development branch, a separate cookie secret and `BETTER_AUTH_URL=http://localhost:3000`. Use a development branch that allows localhost. For a fresh project enable managed Auth via `neon deploy` before `npm run db:setup`. Set `DATABASE_URL_UNPOOLED` locally for database tests. The production database already has the required tables.

- `npm run dev` starts the app.
- `npm run check` and `npm test` verify TypeScript and unit tests.
- `npm run db:test` uses temporary tables in a rolled-back Neon transaction. Route tests simulate the signed-in identity.
- `npm run build` then `npm run e2e` exercises the production build on desktop and phone layouts in Chrome. Browser tests simulate Google and notebook HTTP responses. The real signed-out routes reject password requests. Set `MARGIN_CHROMIUM=1` to use an installed Playwright Chromium.
- On the deployed site, complete Google consent and check your library and quiz history. Once **Sign out** is enabled, open the same account on your phone. Confirm that sign-out closes access.

## Storage and recovery

Notebook ownership follows the Neon user ID. Earlier password accounts and their data remain in Neon. Use the same Google address as before. If you see an unexpected empty notebook, stop before importing and check the provider link in Neon. Margin never moves records based on a matching email address alone. Each tab also sends an account marker to reject saves after account changes. Neon stores the name and setup state in `margin_profiles`. Older `margin_study` rows remain intact. Updates use `margin_notebooks` and `margin_entries`, with large uploads staged in `margin_uploads` before publishing. Retired mixed sessions lose only the unfinished run. Submitted attempts and paused quizzes survive.

If access checks fail, disable sign-in and writes by removing the server-side database connection setting and redeploying. Preserve backups, browser storage and all Neon records. Return to a restricted build with compatible storage before opening access again. Never assign one user’s rows to another. Repeat the two-account test before release.
