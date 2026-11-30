# RailFood – Quick Run Guide (Windows)

Short version of README.md. Follow it from top to bottom. Each step is explained in detail in the README under the same number.

## A. One-time setup

1. **Install Node.js LTS** from https://nodejs.org. Check it with `node -v` and `npm -v`.
2. **Unzip** `RailFood-Platform.zip`, open the `railfood-platform` folder in VS Code, then open **Terminal → New Terminal**.
3. **Supabase project:** go to https://supabase.com → New project. Copy the **Project URL** and the **Publishable key** (Project Settings → API Keys).
4. **Database:** Supabase → SQL Editor → paste all of `supabase/all_in_one_setup.sql` → Run. Then paste `supabase/seed.sql` → Run.
   *Already ran an older version? Just run both files again. No reset needed.*
5. **Auth settings:** Authentication → Sign In / Providers → Email → **Confirm email: OFF** (easier for the demo). Then Authentication → URL Configuration → Site URL = `http://localhost:5173`.
6. **Frontend config:**
   ```powershell
   Copy-Item .env.example .env
   npm run lan-ip
   ```
   Edit `.env` with your URL and key. Set `VITE_APP_URL=http://YOUR-WIFI-IP:5173` (from `npm run lan-ip`) so QR codes work on phones.
7. **Install and run:**
   ```powershell
   npm install
   npm run dev
   ```
8. **Admin account:** register at `http://localhost:5173/register`. Then in the SQL Editor run:
   ```sql
   update public.profiles set role = 'admin' where email = 'YOUR-EMAIL';
   ```
   Log in at `/admin/login`.
9. **Vendor account (optional):** register a second account. Then go to Admin → **Vendors** → enter its email and company name (e.g. `Annapurna Caterers`). The vendor logs in at `/vendor/login`.
10. **EmailJS:** create a service and a template (see `email-templates/`), copy the 4 keys, and allow non-browser API calls (README Step 7).
11. **Edge Functions + secrets:**
    ```powershell
    Copy-Item supabase/functions/.env.example supabase/functions/.env
    # edit supabase/functions/.env (EmailJS keys, APP_URL; EMAIL_TEST_MODE=true to skip real emails)
    npx supabase login
    npx supabase link --project-ref YOUR_PROJECT_REF
    npx supabase functions deploy submit-guest-complaint --no-verify-jwt --use-api
    npx supabase functions deploy resolve-complaint --no-verify-jwt --use-api
    npx supabase functions deploy send-resolution-email --no-verify-jwt --use-api
    npx supabase functions deploy retry-resolution-email --no-verify-jwt --use-api
    npx supabase secrets set --env-file supabase/functions/.env
    ```

## B. Generate and scan a QR code

1. As admin: **Food Packages → New package** (or open *Veg Thali (Standard)* from the demo data).
   As vendor: **Vendor portal → New package & QR code**.
2. In the **QR code** card: **Download PNG** or **Print label**.
3. Phone on the **same Wi-Fi** → open the normal camera app → scan the QR code → the complaint form opens.
   (If you see a yellow "points to localhost" warning, fix `VITE_APP_URL` as in step A6, restart `npm run dev`, and download the QR code again.)
4. In-app scanner on a phone: run `npm run dev:https` and open `https://YOUR-WIFI-IP:5173/scan`. Accept the certificate warning, then allow the camera.
5. For the final demo, deploy free on Vercel (README Step 11). QR codes then work from any network.

## C. Demo flow

Submit a complaint on the phone → admin dashboard → open the complaint → set priority and team → **Resolve Complaint** → the passenger gets the email → track it at `/track`.
