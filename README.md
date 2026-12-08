# Whispers of Night — Write • Reflect • Remember

Next.js 14 + TypeScript + Tailwind + Supabase (Auth, Postgres, Storage, RLS) PWA, deployed on Vercel.

## 1. Supabase setup
1. Create a project at supabase.com.
2. SQL Editor → paste and run `supabase/schema.sql` (tables, RLS policies, storage buckets, sign-up trigger, account-deletion function).
   For an existing database, run `supabase/e2ee-schema-migration.sql` before enabling encryption, and `supabase/profile-settings-migration.sql` for profile preferences. Back up the database first. The E2EE migration only prepares the schema; the app encrypts existing rows in the browser after the user signs in.
3. Authentication → URL Configuration: set Site URL to your Vercel URL (and add `http://localhost:3000/**` and `https://YOUR-APP.vercel.app/**` as redirect URLs). For quick testing you may turn off "Confirm email".
4. Project Settings → API: copy the Project URL and anon key.

## 2. Run locally
```bash
cp .env.example .env.local   # fill in the two values
npm install
npm run dev                  # http://localhost:3000
```

## 3. Deploy to Vercel
Push to GitHub → import the repo in Vercel → add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` → deploy.
Open the site on Android Chrome → menu → "Install app" (PWA).

## Feature map (proposal section → code)
- 6.1 Auth: `app/(auth)/*`, `middleware.ts` (protected routes)
- 6.2 Dashboard: `app/(app)/dashboard`
- 6.3 Diary: `components/EntryEditor.tsx` (six diary fonts, app-wide font preferences, font sizes, text colors, highlighting, alignment, scenic themes, lists, autosave drafts, photos, tags, mood and sticker packs)
- 6.4 Calendar: `app/(app)/calendar`
- 6.5 Mood: `app/(app)/mood`, `components/MoodCharts.tsx`
- 6.6 Search/Favourites: `app/(app)/search`, `favourites`
- 6.7 Settings/Profile: `app/(app)/settings`, `profile` (PIN lock with configurable app-background/inactivity timeout)
- 6.8 Export/Backup: `lib/backup.ts` (PDF, TXT, JSON backup + restore)
- Extras from the reference app: sticker packs (including app-wide mood styles), fonts, backgrounds, voice notes, biometric unlock (WebAuthn)

## Security notes
- All tables have RLS (`auth.uid() = user_id`); storage buckets are private with per-user folders and signed URLs.
- The PIN/biometric lock is a device-level privacy screen (PBKDF2-hashed PIN), not a substitute for RLS or encryption.
- Diary entries, moods, special moments, photos, and voice notes are encrypted in the browser before upload. The app derives a vault-wrapping key from the account password with PBKDF2 and a random per-user salt.
- Forgetting, resetting, or changing the account password makes the encrypted diary unrecoverable. Supabase Auth receives the password for sign-in, so this is not end-to-end encryption against the authentication service. Profile details, email, avatar, app preferences, and downloaded backups are not end-to-end encrypted. Old database backups may retain plaintext until they expire.
- Backups exclude photos and voice notes. PDF export supports Latin characters only.
- Reminders fire only while the app/browser is running (no server push).
- Diary font families are loaded from Google Fonts. Lora, Playfair Display, Caveat, Dancing Script and Poppins use the SIL Open Font License 1.1; Special Elite uses the Apache License 2.0.