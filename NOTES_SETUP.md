# Notes and poems

The notes editor saves drafts and published pieces through `/api/notes`. Published
notes are visible to everyone. Drafts require editor sign-in.

## Local development

Run `npm install` and `npm run dev`. Open **Notes → Write a note**. Without a
configured database, development uses `.data/notes.json`, which is ignored by
Git. The loopback-only default editor password is `local-editor`. Set
`NOTES_EDITOR_PASSWORD` in `.env.local` to use your own password.

## Production on Vercel

1. Create a Supabase project and run `supabase/notes.sql` in its SQL editor.
2. Optionally run `supabase/notes-seed.sql` to import the existing pieces.
3. Set `SUPABASE_URL`, `SUPABASE_SECRET_KEY` and
   `NOTES_EDITOR_PASSWORD` in the Vercel project’s environment variables.
   Use a unique password of at least 16 characters.
4. Redeploy. Sign in from **Notes → Write a note**.

Keep the Supabase secret key and editor password on the server. Never prefix
them with `VITE_` or commit them. Production uses the database and never the
development file store. Static-only hosting cannot run the API.
