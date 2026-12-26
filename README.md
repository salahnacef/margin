# Margin

A private study notebook for quizzes and visual revision. Sign in with Google, choose a name once, then import JSON. The same account opens the same notebook on other devices.

## Keep your existing work

1. On the original device, open the exact site and browser profile you studied in. Save **Library → Download backup** before switching deployments. If a previous sample tab is still open, download its backup before closing it. The sample was temporary.
2. On first sign-in, check the destination email. Choose **Use this browser’s notebook** if offered, **Restore a backup** for a private Margin backup, or **Start fresh**. A copy requires confirmation and an empty account. The original stays in browser storage. A different hostname, port or browser cannot read that copy directly.
3. For lesson or certification JSON, start fresh and use **Import JSON**. The first upload screen also has **View required format** with a prompt you can copy into ChatGPT. CSV files are reports. Only a notebook backup carries your full history and draft answers.
4. Wait for **Synced** before switching devices. Newer data loads when you return to the tab. If another device saved first, download a backup of your unsaved changes before reloading. Later, **Library → Import JSON → Restore backup** explicitly replaces the whole notebook after confirmation. Save a separate backup before replacing anything.

## Study

Choose topics under **Practice**, expand categories and adjust the question counts. Start the quiz, select your answers and optionally mark **I guessed**. Review the explanation after each answer. Pause to resume later. In **Revise**, select a lesson and tap a diagram step to read its explanation. Hide labels to test yourself.

For individual lessons, use **Library → Turn a transcript into a pack**. Check generated questions against your source. Keep IDs stable when requesting additions. Review private reports before sharing them with ChatGPT. Margin never sends them automatically.

## AWS Certified AI Practitioner

1. Save [the complete AIF-C01 JSON](certifications/AWS-AI-Practitioner.json). Use **Import JSON**, check the preview and choose **Add to library → Import certification**.
2. Open **Practice → AWS**. Expand a category to see individual subjects. A new notebook starts with the first subject selected. The square beside AWS toggles the entire topic. Choose only the material you want. Margin never tracks video completion.
3. For an even mix, enter a category total. It is shared among selected subjects, or all subjects if none are checked. Small pools give their unused places to others. For exact counts, edit the individual rows. Each new selection starts at five or the available number if smaller. Blank means zero. Counts and open rows persist.
4. Only submitting an answer counts it as seen. Within each subject, random ties are broken within four groups in order of priority — new or due, wrong, correct guesses, confident answers. Two consecutive confident correct answers in different sessions establish mastery. After two other completed sessions in the same category without that question, it joins the new pool. A later mistake or guess resets the streak.
5. In **Library**, download **Complete certification JSON** plus either **Performance CSV** (every submission) or **Weaknesses CSV** (unresolved wrong answers, guesses and missed recall details). Use **Expand a certification** in ChatGPT. Only additions are imported. IDs with changed content are reported and skipped. Omitted material stays. A notebook backup separately contains private progress, drafts and settings.

Edition 1 covers 41 subjects with 82 paired recall cards and 179 original scenarios. The [course index](certifications/course-map.md) maps the 206 supplied timestamps. [AWS objectives](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01.html) guide coverage. [AWS preparation resources](https://aws.amazon.com/certification/certified-ai-practitioner/), [a practice sampler](https://portal.tutorialsdojo.com/courses/free-aws-certified-ai-practitioner-practice-exams-aif-c01-sampler/), [community feedback](https://www.reddit.com/r/AWSCertifications/comments/1xeo1ws/passed_my_ai_practitioner_certification/) and [an independent study account](https://dev.to/khoahd7621/how-i-passed-aws-certified-ai-practitioner-aif-c01-22d1) informed the practice format. Personal reports cannot predict exam frequency. Check the linked AWS references after answering. These exercises do not reproduce live exam questions or simulate exam scoring.

## Configure Google and Vercel

Use Node 24, the Next.js preset and the repository root. Add these server-side variables in Vercel Production and use separate development settings in `.env.local`. See [.env.example](.env.example). Keep production credentials out of previews, Git and chat.

| Variable               | Value                                                                           |
| ---------------------- | ------------------------------------------------------------------------------- |
| `DATABASE_URL`         | Pooled connection string for the linked Neon project                            |
| `BETTER_AUTH_URL`      | Exact public origin without a path. Use `http://localhost:3000` for development |
| `BETTER_AUTH_SECRET`   | A private random secret of at least 32 bytes per environment                    |
| `GOOGLE_CLIENT_ID`     | Web application client ID                                                       |
| `GOOGLE_CLIENT_SECRET` | Matching client secret                                                          |

1. Create a web client in [Google Auth Platform](https://console.cloud.google.com/auth/clients) with an External audience and only basic identity information. Use separate clients for development and production. Add testers while testing.
2. Register the [Better Auth redirect](https://better-auth.com/docs/authentication/google) exactly. The current production example is `https://margin-mu-flax.vercel.app/api/auth/callback/google`. Local development uses `http://localhost:3000/api/auth/callback/google`. If the hostname changes, update the redirect and `BETTER_AUTH_URL` together.
3. Redeploy after setting the variables. Missing settings disable sign-in and imports. If the original browser data is available, a backup download remains accessible on the unconfigured site.
4. Before public launch, confirm domain ownership, review the [Google production requirements](https://developers.google.com/identity/protocols/oauth2/production-readiness/overview) and [policies](https://developers.google.com/identity/protocols/oauth2/policies). Review the public home page, `/privacy` and `/terms`, provide an operator contact for removal requests and publish the external app. Managed Google accounts may have organization restrictions.
5. Sign in on a computer, import AWS, answer a question and pause. Wait for **Synced**. On a phone, use the same site and Google account. Verify the name, lessons and paused quiz. Make another change and return to the desktop tab. Test sign-out, Back and a different Google account to check separation.

## Development and verification

Run `npm ci` and configure `.env.local`. The linked Neon project already has [the notebook schema](scripts/notebook.sql). For a new database run `npm run db:setup`. To upgrade an existing Margin database run `node --env-file=.env.local scripts/migrate.mjs`. Set `DATABASE_URL_UNPOOLED` locally for migrations and database tests.

- `npm run dev` starts the app. Open the origin configured above.
- `npm run check` and `npm test` verify TypeScript and unit tests.
- `npm run db:test` uses temporary tables in a rolled-back Neon transaction. Route tests simulate the signed-in identity.
- `npm run build` then `npm run e2e` exercises the production build on desktop and phone layouts in Chrome. Browser tests substitute account and notebook HTTP responses for signed-in flows. Real signed-out endpoints are tested separately. Set `MARGIN_CHROMIUM=1` to use an installed Playwright Chromium.

## Storage and recovery

Server sessions determine ownership. Each tab also sends an account marker to reject saves after account changes. Neon stores the name and setup state in `margin_profiles`. Older `margin_study` rows remain intact. Updates use `margin_notebooks` and `margin_entries`, with large uploads staged in `margin_uploads` before publishing. Retired mixed sessions lose only the unfinished run. Submitted attempts and paused quizzes survive.

If access checks fail, disable sign-in and writes by removing a required Google setting and redeploying. Preserve backups, browser storage and all Neon records. Return to a restricted build with compatible storage before opening access again. Never assign one user’s rows to another. Repeat the two-account test before release.
