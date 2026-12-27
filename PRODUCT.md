# Margin

## Purpose

Each learner uses Margin for technical detail recall and certification practice. After studying a lesson, the learner brings a structured pack from ChatGPT and later returns results to ChatGPT for targeted follow-up. Short sessions should work after a long day on either phone or desktop.

## Platform

Web. The interface and study material are in English. Provide touch and keyboard access, visible focus, and reduced motion. Show the name Margin without a graphic mark.

## Study flow

Create an email account or sign in with Google, choose a name once and optionally transfer a previous notebook into an empty account. Start with a JSON upload and a copyable prompt. Practice starts with topics, categories, subjects and question counts. Keep guesses separate from confident answers and preserve submitted attempts for scheduling and reports. Revise uses visual explanations. Library handles imports, exports and backups.

## Stack

Next.js and TypeScript with Postgres on Neon and email sign-in via managed Neon Auth. The existing Google sign-in uses Better Auth. Each provider identity has a private notebook even when the addresses match. Browser storage is a read-only recovery source for earlier versions. Preserve session resumption, history and stable content IDs across devices.
