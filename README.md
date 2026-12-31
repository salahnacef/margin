# Margin

**[Try Margin](https://margin-mu-flax.vercel.app/) · [Sample lesson](samples/cache.json) · [Engineering decisions](#engineering-decisions) · [Run locally](#run-locally)**

Margin is a study app for testing what you remember from a course. Import a lesson, take a short quiz, then use an interactive diagram to revisit the parts you missed.

I built it while preparing for the AWS AI Practitioner exam. I kept saving notes after each video and rarely opened them again. What I wanted to know was whether I could still answer a question about the material a week later.

## Try a three-question quiz

1. Open [cache.json](samples/cache.json) and click **Download raw file** on GitHub.
2. [Open Margin](https://margin-mu-flax.vercel.app/), sign in with Google and enter your name. On your first visit, choose **Start fresh**.
3. Choose **Import JSON**, select the file and click **Add to library**. Then click **Start quiz**.
4. Select an answer and click **Check answer**, or click **Skip**. Both reveal the explanation for every choice. A skip counts as incorrect and keeps the question open.
5. Click **Open board**. Try **Hide labels** and trace what happens when the cache misses.

![Margin’s revision board for cache-aside reads. The application, cache and database appear on the left, with the selected step explained on the right.](docs/cache-aside.png)

## How practice works

Choose a topic, expand its categories and set a question count for each subject. A category total splits the questions across its selected subjects. Margin remembers your choices and lets you resume a paused quiz on another device.

**The next quiz depends on what you answered.** Say a subject has 20 questions. You answer 10 today and request 15 next time. Margin gives you the 10 unseen questions first, then fills the remaining five from previous attempts, prioritizing mistakes and skips.

Two correct answers in separate quizzes mark a question as mastered. After two more completed quizzes in the same category without that question, it returns to the same priority as unseen questions. The interval follows your practice sessions, so taking a week off doesn't create a backlog.

## Study material

| File                                                                     | What you can try                                                              |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| [Cache-aside reads](samples/cache.json)                                  | Trace a request across an application, a cache and a database.                |
| [Retrieval-augmented generation](samples/rag.json)                       | Explore how chunking and embeddings affect retrieval.                         |
| [AWS Certified AI Practitioner](certifications/AWS-AI-Practitioner.json) | Select from 41 subjects, 82 recall cards and 121 original practice questions. |

For your own material, use **View required format** on the first upload screen. It gives you a prompt to use with your notes or a transcript in ChatGPT. Review the generated JSON before importing it. Margin doesn't send your notes or results to ChatGPT.

**Each answer choice needs a stable `conceptId`.** Give rewordings of the same idea the same ID. Within a subject, any two questions may share at most one answer concept, including wrong choices. Margin checks both the file and your existing questions. Missing IDs or repeated pairs reject the entire import. Use **Copy issues** to send the conflicts back for revision. Margin relies on consistent labels to recognize paraphrases.

For a certification, **Library** exports the complete question bank as JSON and your performance or unresolved weaknesses as CSV. Use the [follow-up prompts](study-prompts.md) to create another edition. Routine updates add new material and flag conflicting IDs while preserving your answers.

**Upgrading the original AWS bank** is a one-time exception. In **Library**, import the complete [second edition](certifications/AWS-AI-Practitioner.json), choose **Save backup first**, then **Replace AWS bank** → **Replace and reset**. This clears AWS attempts and ends a paused quiz containing AWS questions. Other lessons, their answers and unrelated quizzes stay intact. Older notebook backups still open through **Restore backup**.

<details>
<summary>AWS study sources</summary>

The [course index](certifications/course-map.md) connects video timestamps to exam objectives. The [AWS exam guide](https://docs.aws.amazon.com/aws-certification/latest/ai-practitioner-01/ai-practitioner-01.html) informed topic coverage. The questions are independent practice exercises. They do not reproduce live exam questions or predict an exam score.

[AWS preparation resources](https://aws.amazon.com/certification/certified-ai-practitioner/), [a practice sampler](https://portal.tutorialsdojo.com/courses/free-aws-certified-ai-practitioner-practice-exams-aif-c01-sampler/), [community feedback](https://www.reddit.com/r/AWSCertifications/comments/1xeo1ws/passed_my_ai_practitioner_certification/) and [an independent study account](https://dev.to/khoahd7621/how-i-passed-aws-certified-ai-practitioner-aif-c01-22d1) informed the practice format. Each question links to AWS documentation after you answer.

</details>

## Engineering decisions

Margin uses **Next.js, React and TypeScript** with **Neon Postgres** and Google sign-in through **Neon Auth**. Vercel hosts the live app.

| Problem                                                     | Implementation                                                                                                                                                             |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A random quiz can keep repeating familiar questions.        | The [planner](lib/planner.ts) ranks questions within each subject and randomizes ties. [Planner tests](tests/planner.test.ts) cover review intervals and selection counts. |
| A revised lesson could invalidate earlier answers.          | [Zod schemas](lib/pack.ts) validate imports. The [certification importer](lib/certification.ts) matches stable IDs and keeps the original when content conflicts.          |
| A phone and a laptop can save different versions of a quiz. | The [server](lib/cloud.ts) checks the notebook revision inside a transaction. If a newer save exists, the user can back up the local copy before reloading.                |
| Large imports can fail partway through.                     | The [client](lib/sync.ts) splits large uploads into chunks. The server stages them separately and applies the complete change in one transaction.                          |

## Run locally

Use Node.js 24 and npm. You can run the unit tests without a database or Google credentials.

```sh
git clone https://github.com/salahnacef/margin.git
cd margin
npm ci
npm test
```

To run the full app, create a development branch in [Neon](https://console.neon.tech), enable managed Neon Auth and configure [Google sign-in](https://neon.com/docs/auth/guides/setup-oauth). Enable Google only, disable email and password sign-in and allow `http://localhost:3000` as a trusted origin.

Copy [.env.example](.env.example) to `.env.local` and fill in the values for that branch.

| Variable                  | Local value                                                                   |
| ------------------------- | ----------------------------------------------------------------------------- |
| `DATABASE_URL`            | Pooled Postgres connection string                                             |
| `DATABASE_URL_UNPOOLED`   | Direct connection string for setup and database tests                         |
| `BETTER_AUTH_URL`         | `http://localhost:3000`                                                       |
| `NEON_AUTH_BASE_URL`      | Full Auth URL for the branch, including the database and auth path            |
| `NEON_AUTH_COOKIE_SECRET` | A fresh secret for this environment, generated with `openssl rand -base64 32` |

```sh
npm run db:setup
npm run dev
```

Open [localhost:3000](http://localhost:3000). The setup script creates Margin's tables and requires the Neon Auth schema to exist first.

<details>
<summary>Testing and deployment</summary>

- `npm run check` checks TypeScript. `npm test` runs the Vitest unit suite.
- `npm run db:test` uses temporary tables in a rolled-back transaction. Run it against your development branch.
- `npm run build` followed by `npm run e2e` runs Playwright in Chrome at desktop and phone sizes. The signed-in flows use simulated Google and notebook responses. Set `MARGIN_CHROMIUM=1` to use an installed Playwright Chromium.

For production, use a separate Neon branch with Auth enabled and run the database setup against it. Configure your own Google web client with the exact callback URL shown by Neon. Store the Google client ID and secret in Neon. Add your production origin to Neon's trusted domains. See the [Neon production checklist](https://neon.com/docs/auth/production-checklist).

Set the four runtime variables in Vercel, omitting `DATABASE_URL_UNPOOLED`. Use your exact HTTPS origin without a trailing slash for `BETTER_AUTH_URL` and generate a separate cookie secret. Redeploy and test Google sign-in, quiz resumption on a second device and sign-out.

</details>

<details>
<summary>Backups and older notebooks</summary>

**Library → Download backup** saves your lessons, history, settings and active quiz. Keep this file private. Restoring it through **Import JSON** replaces the current notebook after confirmation. A certification JSON contains study material only.

If you used the browser-only version, open the original site on the same browser and device. On first sign-in, confirm the destination account and choose **Use this browser’s notebook**. The transfer requires an empty account and leaves the original browser copy intact. To move between sites, use a backup instead.

Margin identifies a notebook by the Neon user ID. If an older account appears empty after switching sign-in methods, check the provider link before importing. A matching email alone does not transfer ownership.

</details>
