# Money ledger
1. Install Node.js (20 or later).
2. Create a Supabase project. In SQL Editor, run supabase/schema.sql once.
3. Copy .env.example to .env.local and fill in the project URL and anon/publishable key. Never use the secret/service key.
4. Run: npm install, then npm run dev. Open http://localhost:3000
5. Deploy: push to GitHub, import into Vercel, add the same two variables, then set the Vercel URL as the Site URL in Supabase Auth settings.

## Before launch
- Test with two accounts: neither should see the other's data.
- Add password reset, a privacy policy, custom email (SMTP), backups and rate/CAPTCHA protection.
- Enter income each month as an income transaction.

## Added features
- Password reset: set Supabase Site URL and Redirect URL to your site; configure custom SMTP.
- Restore adds missing transactions and overwrites settings with the backup values.
- Offline: previously opened months are view-only.
- Edit the contact and date in app/privacy/page.js.
