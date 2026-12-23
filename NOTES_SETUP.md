# Supabase Auth and writing studio

The studio and reader accounts use Supabase Auth. Publishing and moderation
require a user ID in `portfolio_admins`. No shared editor password is used.

## Database

For a new project run `supabase/notes.sql`, `supabase/community.sql`, then
`supabase/auth.sql` in the Supabase SQL Editor. If you already ran the first
two, run only `auth.sql`. The optional `notes-seed.sql` imports sample writing.
The old custom reader tables remain private. Their accounts and comments do
not automatically migrate to Supabase Auth.

For the contact form and studio inbox, also run `supabase/contact.sql`.
It creates the private attachment bucket and inquiry table. Run it after
`community.sql`, which supplies the contact rate limiter.

## Vercel environment variables

Set these under Project Settings → Environment Variables for Production.

- `SUPABASE_URL` — project URL
- `SUPABASE_PUBLISHABLE_KEY` — publishable key beginning `sb_publishable_`
- `SUPABASE_SECRET_KEY` — server-only secret key beginning `sb_secret_`
- `SITE_URL` — public HTTPS site origin
- `COMMUNITY_SECRET` — random 32+ character secret for unsubscribe links
- `RESEND_API_KEY` and `EMAIL_FROM` — Resend key and verified sender
- `CRON_SECRET` — separate random secret for the notification worker
- `CONTACT_EMAIL` — optional inbox notification address, defaults to `fisayomiariyo@gmail.com`

Remove `NOTES_EDITOR_PASSWORD` if previously configured. Never expose the
secret key or other secrets through public variables. Redeploy after changes.

## Supabase Auth

In Authentication settings enable email confirmation. Set the Site URL to
your public site and add `https://YOUR_SITE/account` and
`https://YOUR_SITE/account/reset` to allowed redirect URLs. Configure custom
SMTP for confirmation and recovery emails before opening registration.
Resend can provide SMTP credentials.

## Create the admin

1. After deployment, visit `/account` and create the account with
   `fisayomiariyo@gmail.com`. Confirm the email using the link.
2. In Supabase SQL Editor run `supabase/promote-admin.sql` once. It grants
   studio access to the confirmed account's user ID.
3. Sign in at `/studio`. Other confirmed users can comment and subscribe
   without publishing access.

## Notifications

Publishing a new piece queues emails for opted-in readers. Editing a published
piece does not send another notification. A daily Vercel cron retries queued
deliveries, with up to 20 jobs per run. For larger audiences, adjust the
schedule and batch size for your hosting plan and monitor pending jobs.

## Contact requests

Visitors can send a project inquiry or request a video call at `/contact`.
Call requests are arranged manually by replying to the visitor. There is no
embedded video service. Review requests and private attachments at
`/studio/inbox` after signing in as an admin. Email alerts require the Resend
variables above. Redeploy after adding environment variables or code.

Self-service booking uses the configured Google Calendar booking link by
default. To change it, create an appointment schedule in Google
Calendar with Google Meet, or a Cal.com event with Google Meet. Copy the
public booking page URL into the Vercel variable `VITE_BOOKING_URL` and
redeploy. Visitors can also request a call through the form.

## Local development

Run `npm install` and `npm run dev`. Configure the Supabase variables in
`.env.local` for authentication and editing. Without Supabase, the public
development notes use the local sample file. No local editor password bypass
is available.
