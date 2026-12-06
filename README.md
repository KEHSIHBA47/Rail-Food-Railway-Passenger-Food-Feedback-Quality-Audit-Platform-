# RailFood – Railway Passenger Food Feedback & Quality Audit Platform

RailFood is a full-stack college project. Railway passengers scan the QR code printed on an **authorized food package**, and a complaint form opens with the product, vendor and batch already filled in. **No login or registration is needed.** Railway administrators review the complaint, investigate it, record corrective action and resolve it. When they resolve it, the passenger gets an **email through EmailJS**.

```
Scan QR code → Complaint form opens → Package details load automatically
→ Passenger enters details + photos → Complaint saved in Supabase
→ Admin investigates → Admin resolves → Passenger gets an email (EmailJS)
```

| Part | Technology |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, JavaScript (JSX), Tailwind CSS, Lucide icons |
| Forms | react-hook-form, zod, @hookform/resolvers |
| Charts / dates / toasts | Recharts, date-fns, react-hot-toast |
| QR codes | `qrcode` (generate PNG), `html5-qrcode` (scan with camera) |
| Backend | Supabase: PostgreSQL, Auth, Storage, Edge Functions, Row Level Security |
| Email | EmailJS REST API (called only from a Supabase Edge Function) |

> **Now built with Next.js.** The frontend moved from Vite + React Router to Next.js (App Router) in December 2026. Every page, URL, feature and the Supabase backend are unchanged. The original Vite version is kept on the git branch `legacy-vite`.

> **JavaScript only.** There are no `.ts` or `.tsx` files anywhere. Run `npm run check:no-ts` to confirm.

---

## Contents

1. [Features](#features)
2. [Already ran an older version? (upgrade, no reset needed)](#already-ran-an-older-version)
3. [Windows setup, step by step (Steps 1 to 13)](#windows-setup-step-by-step)
4. [Scanning QR codes with a phone](#scanning-qr-codes-with-a-phone)
5. [Where QR codes are generated](#where-qr-codes-are-generated)
3. [Quick command summary](#quick-command-summary)
4. [Database structure](#database-structure)
5. [Security design](#security-design)
6. [Project structure](#project-structure)
7. [Testing guide](#step-13--test-the-complete-application)
8. [Troubleshooting](#troubleshooting)
9. [What was tested by the developer](#what-was-tested)

---

## Features

**Passengers (no login)**
- Scan a QR code with the phone camera, the in-app scanner (`/scan`), or a photo of the QR code.
- The package is verified on the server. Unknown QR codes and deactivated packages show a clear error.
- Complaint form: name, email, optional phone, 8 categories, a 1 to 5 star rating, a description, an optional train and station, and up to 5 photos (with preview, remove, type and size checks, and an upload progress bar).
- A confirmation page shows the complaint reference (e.g. `RF-2026-000001`) and a private tracking code.
- Track a complaint at `/track` with the reference plus the tracking code **or** the email used. Internal notes are never shown.

**Optional passenger account**
- Register and log in (Supabase Auth). Complaints submitted while logged in appear on `/dashboard`. You can edit your profile on `/profile`.

**Food vendors (vendor portal, `/vendor`)**
- A vendor account is approved by an admin (never self-selected).
- Vendors create food packages **only under their own vendor name**, and generate, download (PNG) or print a QR label for each batch.
- They see their packages and complaint **counts** only. Vendors never see passenger names, emails or complaint details.
- Only admins can activate or deactivate packages.

**Administrators**
- Secure admin login with a role check (`/admin/login`).
- A dashboard with real statistics: totals, new, pending, under investigation, resolved, rejected, average rating, and charts by category, by vendor and over time. It also lists high-priority hygiene complaints and recent complaints, and has filters for date, status, category, vendor, station and priority.
- Complaint management: search, filters, sorting, pagination, a details page, private image viewing, status, priority, assigned team, corrective action, public remarks, internal notes, and an activity log.
- **Resolve Complaint** runs a secure Edge Function that sends the EmailJS email. Email status is shown (Pending, Sent, Failed) with a **Retry** button. Duplicate emails are blocked.
- Food packages: create a package, which gets a secure random token. Generate its QR code, download it as PNG, activate or deactivate it, and see its complaint history.
- Vendors page: give or remove vendor access.
- Quality audits: create and edit audits, view audit history per vendor, mark corrective action completed, see related complaints, and list vendors with repeated complaints.

---

## Already ran an older version?

**You do NOT need to reset your database.** Every SQL file is written to be run again safely. Just:

1. Open the new `supabase/all_in_one_setup.sql` → paste it into **SQL Editor** → **Run**. This adds the table permissions, the vendor portal and the other fixes, and keeps your data.
2. Run `supabase/seed.sql` again. This is safe: it does not create duplicates.
3. Redeploy the Edge Functions (Step 12). `resolve-complaint` changed.
4. Replace your project folder with the new one from the zip, copy your old `.env` file into it, and run `npm install`.

Want a completely clean start instead? Run `supabase/reset_database.sql` (it **deletes all RailFood data**), then `all_in_one_setup.sql` and `seed.sql`, then do Step 6 again.

---

## Windows setup, step by step

> Commands below are typed in **PowerShell** or **Command Prompt** inside the project folder, unless stated otherwise.
> To open a terminal in the folder: open the `railfood-platform` folder in File Explorer, click the address bar, type `powershell` and press Enter. You can also use **Terminal → New Terminal** in VS Code.

### Step 1 – Install Node.js LTS

1. Go to <https://nodejs.org> and download the **LTS** version (22.x or newer). Install it with the default options.
2. Close and reopen your terminal, then check:

```powershell
node -v
npm -v
```

You should see version numbers such as `v22.x.x` and `10.x.x`. Next.js needs Node **20.9 or newer**.

### Step 2 – Install Visual Studio Code

Download it from <https://code.visualstudio.com> and install it. Then **File → Open Folder…** and choose the `railfood-platform` folder (the one that contains `package.json`).
Recommended extensions (VS Code will offer them): *Tailwind CSS IntelliSense* and *Deno*. The Deno extension is only for reading the Edge Function code.

### Step 3 – Create a Supabase project and get your keys

1. Go to <https://supabase.com>, sign up for free, and click **New project**.
2. Choose a name (e.g. `railfood`), set a database password (save it), and pick a region near you (e.g. Mumbai). Wait about 2 minutes.
3. Get the **Project URL**: **Project Settings → Data API** (older dashboards call it **API**). It looks like `https://abcdefghijkl.supabase.co`.
   The part before `.supabase.co` (e.g. `abcdefghijkl`) is your **project ref**. You need it in Step 12.
4. Get the **Publishable key**: **Project Settings → API Keys**. Copy the key that starts with `sb_publishable_...`.
   On older projects, the **anon public** key on the "Legacy API keys" tab also works.

> ⚠️ Never copy the **secret** / **service_role** key into the frontend or `.env`. The Edge Functions receive it automatically from Supabase.

### Step 4 – Create the database (run the SQL migrations)

Open **SQL Editor → New query** in the Supabase dashboard.

**Option A (easiest):** open `supabase/all_in_one_setup.sql` in VS Code, copy everything, paste it into the SQL Editor, and click **Run**. You should see *"Success. No rows returned"*.

**Option B (one file at a time, in this exact order, all 7 files):**

| Order | File | What it creates |
|---|---|---|
| 1 | `supabase/migrations/20261125000001_profiles_and_helpers.sql` | pgcrypto, `profiles`, `is_admin()`, sign-up trigger, role protection, profiles for existing users |
| 2 | `supabase/migrations/20261125000002_core_tables.sql` | all tables, constraints, indexes, the complaint number sequence |
| 3 | `supabase/migrations/20261125000003_functions_and_triggers.sql` | complaint numbers, priority, status history, audit logs, public + admin functions |
| 4 | `supabase/migrations/20261125000004_row_level_security.sql` | Row Level Security on every table |
| 5 | `supabase/migrations/20261125000005_storage.sql` | the private `complaint-images` bucket + its policy |
| 6 | `supabase/migrations/20261125000006_vendor_portal.sql` | the vendor role, vendor package rules, vendor admin functions |
| 7 | `supabase/migrations/20261125000007_table_grants.sql` | table permissions (GRANTs). **Always run this last.** New Supabase projects need it, otherwise you get "permission denied for table …" |

**Then (optional but recommended)** run `supabase/seed.sql`. It creates 3 demo food packages and 2 demo audits, so you can test immediately:

- `http://localhost:5173/feedback?token=DEMO-VEG-THALI-001` (active)
- `http://localhost:5173/feedback?token=DEMO-BIRYANI-0002` (active)
- `http://localhost:5173/feedback?token=DEMO-INACTIVE-003` (deactivated, shows an error)

All SQL files can safely be run again.

### Step 5 – Storage (complaint images)

Migration 5 already created the bucket. To check: **Storage** in the dashboard should show a bucket called **`complaint-images`** marked **Private**, with a 5 MB limit and JPG/PNG/WEBP only.

How image security works:
- The bucket is **private**. Images never have a public URL.
- Passengers **cannot** upload directly. The `submit-guest-complaint` Edge Function first checks the package token and each file (type and size). Then it hands out **short-lived signed upload URLs** for a temporary `pending/` folder.
- On submission, the function downloads the start of each file to check that it is a real image (it checks the file's "magic bytes"). It then moves the image to `complaints/<complaint-id>/` and stores only the **path and metadata** in `complaint_images`.
- Only admins have a `select` policy on the bucket, so only admins can create **signed view URLs** (valid for 1 hour).

If you ever need to create the bucket by hand: **Storage → New bucket → name `complaint-images` → leave "Public bucket" OFF**, then re-run migration 5 for the policy.

### Step 6 – Create the first administrator (secure process)

Public registration **always** creates a `passenger`. There is no way to choose "admin" on the website, and a database trigger blocks users from changing their own role. The first admin is created by you, the project owner:

1. **Create the user.** Either register on the website (`/register`) after Step 10, **or** in the dashboard go to **Authentication → Users → Add user → Create new user**, enter an email and password, and tick **Auto Confirm User**.
2. **Give it the admin role.** In **SQL Editor**, run (with your email):

```sql
update public.profiles set role = 'admin' where email = 'your-admin-email@example.com';
select email, role from public.profiles;   -- check
```

3. Log in at `http://localhost:5173/admin/login`.

> Tip for testing: Supabase asks new users to confirm their email by default. For a classroom demo you can turn this off: **Authentication → Sign In / Providers → Email → Confirm email = OFF**. Also set **Authentication → URL Configuration → Site URL** to `http://localhost:5173`.

#### Create a vendor account (for generating QR codes)

1. The vendor registers a normal account at `/register` (or you add the user in **Authentication → Users**).
2. Log in as admin → **Vendors** (left menu) → enter the vendor's email and **company name** (e.g. `Annapurna Caterers`) → **Give vendor access**.
   The SQL alternative is `update public.profiles set role = 'vendor', vendor_name = 'Annapurna Caterers' where email = 'vendor@example.com';`
3. The vendor logs in at `http://localhost:5173/vendor/login` and sees the **Vendor portal**.

### Step 7 – Configure EmailJS (resolution emails)

1. **Create an account** at <https://www.emailjs.com> (the free plan includes 200 emails/month).
2. **Connect an email service:** **Email Services → Add New Service → Gmail** (or another provider) **→ Connect Account → Create Service**. Copy the **Service ID** (e.g. `service_ab12cd3`).
3. **Create the email template:** **Email Templates → Create New Template**.
   - **Subject:** `Your RailFood Complaint Has Been Resolved – {{complaint_reference}}`
   - **Content:** click *Edit Content → Code editor* and paste all of `email-templates/resolution-email.html`. There is also a plain text version in `email-templates/resolution-email.txt`.
   - **To Email** (right side, "Settings"): `{{passenger_email}}`
   - **From Name:** `RailFood Quality & Feedback Team`
   - Save, then copy the **Template ID** (e.g. `template_xy98zw7`).
   - Template variables used: `passenger_name`, `passenger_email`, `complaint_reference`, `complaint_category`, `food_product`, `resolution_summary`, `resolved_at`, `tracking_link`.
4. **Get your keys:** **Account → General / API keys**. Copy the **Public Key** and the **Private Key**.
5. **Allow server (non-browser) access:** **Account → Security**:
   - turn **ON** "Allow EmailJS API for non-browser applications" (required, because emails are sent from a Supabase Edge Function, not a browser);
   - optionally turn **ON** "Use Private Key". RailFood always sends the private key as `accessToken`, so this works.
6. **Store the credentials as Supabase Edge Function secrets** (never in `.env` or React code). Use the dashboard or the CLI:
   - **Dashboard:** **Edge Functions → Secrets** (or **Project Settings → Edge Functions**). Add each one:

     | Name | Value |
     |---|---|
     | `EMAILJS_SERVICE_ID` | your Service ID |
     | `EMAILJS_TEMPLATE_ID` | your Template ID |
     | `EMAILJS_PUBLIC_KEY` | your Public Key |
     | `EMAILJS_PRIVATE_KEY` | your Private Key |
     | `APP_URL` | `http://localhost:5173` (later your real website address) |
     | `EMAIL_TEST_MODE` | `false` (set to `true` to log emails without sending them) |

   - **CLI** (after Step 12's login and link): copy `supabase\functions\.env.example` to `supabase\functions\.env`, fill it in, then run:

     ```powershell
     npx supabase secrets set --env-file supabase/functions/.env
     ```

   `supabase/functions/.env` is listed in `.gitignore`. Do not upload it to GitHub.

### Step 8 – Configure the frontend environment variables

In the project folder:

```powershell
Copy-Item .env.example .env
```

(In Command Prompt: `copy .env.example .env`.) Open `.env` in VS Code and fill in:

```env
NEXT_PUBLIC_SUPABASE_URL=https://abcdefghijkl.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_xxxxxxxxxxxxxxxx
NEXT_PUBLIC_APP_URL=http://localhost:5173
```

`NEXT_PUBLIC_APP_URL` is the address put inside QR codes. To test with a real phone on the same Wi-Fi, use your PC's IP address. Find it with `ipconfig` under "IPv4 Address", e.g. `http://192.168.1.10:5173`. Restart `npm run dev` after changing `.env`.

> Upgrading from the old Vite version? Your old `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and `VITE_APP_URL` names still work (see `next.config.mjs`), so an existing `.env` needs no changes.

### Step 9 – Install dependencies

```powershell
npm install
```

This downloads all the libraries into `node_modules` (about 1 to 2 minutes).

### Step 10 – Run the application

```powershell
npm run dev
```

Open <http://localhost:5173> in Chrome or Edge. Press `Ctrl + C` in the terminal to stop it.
If Windows Firewall asks about Node.js, click **Allow** (only needed for phone testing on your Wi-Fi).

### Step 11 – Build for production

```powershell
npm run build
npm run preview
```

`npm run build` creates the optimized website in the `.next/` folder. `npm run start` serves that build at <http://localhost:4173> (`npm run preview` builds and serves in one step).
**Publish it for free (recommended for the final demo; QR codes then work from any phone, anywhere):**

*Vercel*
1. Push the project to a GitHub repository (do not upload `.env`).
2. Go to <https://vercel.com> → **Add New → Project** → import the repository. The framework is detected as **Next.js**.
3. Under **Environment Variables**, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and set `NEXT_PUBLIC_APP_URL` to your Vercel address (e.g. `https://railfood-yourname.vercel.app`) → **Deploy**.
4. No extra config is needed: Next.js serves every route (like `/feedback?token=…`) directly.

*Netlify:* **Add new site → Import from Git**, Netlify detects Next.js automatically (build command `npm run build`). Add the same three variables.

Then:
- in Supabase, set **Authentication → URL Configuration → Site URL** to the new address and add it under **Redirect URLs**;
- set the Edge Function secret `APP_URL` to the same address (so links in emails work);
- re-download the QR codes, because they now contain the public address.

### Step 12 – Deploy the Supabase Edge Functions

The four functions live in `supabase/functions/` (all JavaScript, `index.js`):

| Function | Who can call it | Purpose |
|---|---|---|
| `submit-guest-complaint` | anyone (guests) | validates and saves complaints and images, rate limiting, anti-spam |
| `resolve-complaint` | admins only | resolves the complaint and sends the EmailJS email |
| `send-resolution-email` | admins only | (re)sends the email for a resolved complaint, never twice |
| `retry-resolution-email` | admins only | retries after a **failed** email |

Run these commands in the project folder. `npx` downloads the Supabase CLI automatically, so there is nothing extra to install.

```powershell
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase functions deploy submit-guest-complaint --no-verify-jwt --use-api
npx supabase functions deploy resolve-complaint --no-verify-jwt --use-api
npx supabase functions deploy send-resolution-email --no-verify-jwt --use-api
npx supabase functions deploy retry-resolution-email --no-verify-jwt --use-api
npx supabase secrets set --env-file supabase/functions/.env
npx supabase functions list
```

- `login` opens your browser so you can approve access.
- `link` asks for the database password from Step 3.
- `--use-api` bundles the code on Supabase's servers, so you do **not** need Docker on Windows.
- `--no-verify-jwt` is required. Guests must be able to submit complaints, and publishable keys are not JWTs. **Every admin function still checks in code** that the caller is logged in and has `role = 'admin'`. The database checks again through `is_admin()`.
- `SUPABASE_URL` and the service key are given to the functions automatically. Do **not** set them yourself. Both the legacy keys and the new `sb_secret_` keys are supported.
- To see logs: **Dashboard → Edge Functions → (function) → Logs**.

### Step 13 – Test the complete application

**Testing mode for email (no EmailJS account needed):** set the secret `EMAIL_TEST_MODE=true`. Resolving a complaint then records the email as *Sent* with the provider response `[TEST MODE] Email NOT actually delivered…` plus all template parameters, so you can check them in the `email_notifications` table. Set it back to `false` for real emails.

**A. Passenger test (no login)**
1. Open <http://localhost:5173> → click **Scan QR / Submit Food Complaint**.
2. Log in as admin in another browser, open **Food Packages → (package) → Download PNG**, and scan it with your phone or with **Scan from photo** on `/scan`. Or just open `http://localhost:5173/feedback?token=DEMO-VEG-THALI-001`.
3. Check that the product, vendor, batch, package ID and station appear and cannot be edited.
4. Fill in your name and **a real email you can read**. Choose a category (e.g. *Food contamination*), tap a star rating, and write a description.
5. Add 1 or 2 photos. Try a `.txt` file or a file over 5 MB too: both are refused. Remove one photo to test removal.
6. Click **Submit Complaint** (click it twice quickly: only one complaint is created). Watch the progress bars.
7. Note the reference (`RF-2026-…`) and the tracking code on the confirmation page.
8. Click **Track complaint**: status *Submitted*. Also try `/track` with the reference + your email.

**B. Administrator test**
1. Log in at `/admin/login` with the account from Step 6.
2. The **Dashboard** shows the new complaint in totals and charts. Try the filters.
3. Open **Complaints** → search for your reference → open it.
4. Review the uploaded images (click one to enlarge).
5. Change the **Priority**, set the **Assigned team** and status *Under Review*, write a public remark, and click **Save changes**.
6. Add an **internal note** (check on the passenger's tracking page that it is NOT visible).
7. Write a **Resolution summary** → **Resolve Complaint** → confirm.
8. Check **Status history** (every change is listed) and the **Activity log**.
9. Check the **Email notification** card says *Sent*. Click Resolve again or call send again: no second email is sent (*already sent*).

**C. Email test**
- Check your inbox for **"Your RailFood Complaint Has Been Resolved – RF-2026-…"**, with the correct reference, category, product and summary. The **Track My Complaint** button opens `/track?ref=…`. Enter your email to see *Resolved*.
- In the Supabase **Table Editor → email_notifications** you should see one row with `status = sent` and `sent_at` filled in.
- **Failure test:** set the secret `EMAILJS_TEMPLATE_ID` to a wrong value, then resolve another complaint. The admin sees *"Complaint resolved, but email notification failed. Please retry the notification."* The complaint stays **Resolved**, and a `failed` row with the error message is saved. Fix the secret, then click **Retry email notification**. It should now be *Sent*.

**D. Security spot-checks**
- While logged out, open `/admin`: you are redirected to the admin login.
- Log in as a normal passenger and open `/admin`: you see *Access denied*.
- Open `/feedback?token=DEMO-INACTIVE-003`: *Package deactivated*. Open `/feedback?token=WRONGTOKEN123`: *Invalid QR code*.
- On `/track`, a wrong tracking code or email returns *Complaint not found*.

---

## Scanning QR codes with a phone

A QR code contains a link such as `http://…/feedback?token=…`. **The phone must be able to open that address.** `localhost` always means "this device", so a QR code that contains `http://localhost:5173` will **not** open on a phone. RailFood shows a yellow warning next to such QR codes.

**Option 1: phone on the same Wi-Fi as your PC (good for testing)**
1. Connect the phone and the PC to the **same Wi-Fi**.
2. In the project folder run `npm run lan-ip`. It prints your PC's address, e.g. `192.168.1.10`.
3. In `.env`, set `NEXT_PUBLIC_APP_URL=http://192.168.1.10:5173` (your number).
4. Restart `npm run dev`. If Windows Firewall asks about Node.js, tick **Private networks → Allow access**.
5. On the PC, open the admin or vendor portal, open a package and click **Download PNG** (or **Print label**). Show the QR on screen or print it.
6. Scan it with the **phone's normal camera app** (or Google Lens). It opens the complaint form on the phone. ✅

Even easier: on the PC, open the site using `http://192.168.1.10:5173` instead of `localhost`. QR codes then automatically use that address.

**Option 2: the in-app scanner (`/scan` page) on a phone**
Browsers only allow the camera on **HTTPS** pages. Run:

```powershell
npm run dev:https
```

Then set `NEXT_PUBLIC_APP_URL=https://192.168.1.10:5173` and open `https://192.168.1.10:5173/scan` on the phone. The browser warns about the certificate ("Your connection is not private"). This is expected for a local test certificate: tap **Advanced → Proceed**. Allow camera access, then point it at the QR code.
(On the PC itself, `http://localhost:5173/scan` works with the webcam without HTTPS. **Scan from photo** works everywhere.)

**Option 3: deploy (best for the final demo)**
Publish the site on Vercel or Netlify (Step 11). The address is HTTPS and public, so the phone camera app **and** the in-app scanner work from any network.

## Where QR codes are generated

| Who | Where | What to click |
|---|---|---|
| **Admin** | `/admin` → **Food Packages** → **New package** (or open an existing package) | The **QR code** card on the right: **Download PNG**, **Print label**, **Copy link**, **Open form** |
| **Vendor** | `/vendor/login` → **Vendor portal** → **New package & QR code** (or **View / download** on a package) | The same **QR code for packaging** card |
| **Demo packages** | Run `seed.sql`, then open **Food Packages → Veg Thali (Standard)** as admin | Download its QR code to test immediately |

Each package gets its own secret random token, so every batch has its own QR code. If you change `NEXT_PUBLIC_APP_URL` (e.g. after deploying), download the QR codes again.

## Quick command summary

```powershell
# one-time
node -v
npm -v
Copy-Item .env.example .env        # then edit .env (Step 8)
npm install

# every time you work on it
npm run dev                         # http://localhost:5173
npm run lan-ip                      # shows your PC's Wi-Fi address for phone testing
npm run dev:https                   # HTTPS dev server (phone camera scanner)

# production build
npm run build
npm run preview                     # build + serve at http://localhost:4173

# Edge Functions (Step 12)
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase functions deploy submit-guest-complaint --no-verify-jwt --use-api
npx supabase functions deploy resolve-complaint --no-verify-jwt --use-api
npx supabase functions deploy send-resolution-email --no-verify-jwt --use-api
npx supabase functions deploy retry-resolution-email --no-verify-jwt --use-api
npx supabase secrets set --env-file supabase/functions/.env

# checks
npm run check:no-ts                 # confirms there is no TypeScript
npm run build:sql                   # regenerates supabase/all_in_one_setup.sql after editing migrations
```

---

## Database structure

| Table | Purpose | Key columns |
|---|---|---|
| `profiles` | one row per user | `id` (= auth user), `full_name`, `email`, `phone`, `role` (`passenger`/`vendor`/`admin`), `vendor_name`, timestamps |
| `food_packages` | authorized packages with QR codes | `package_token` (random, unique), `product_name`, `vendor_name`, `station_name`, `train_number`, `batch_number`, `manufacturing_date`, `expiry_date`, `is_active`, `created_by` |
| `complaints` | passenger complaints | `complaint_reference` (unique, from a sequence), `user_id` (nullable for guests), `food_package_id`, passenger name/email/phone, `category`, `description`, `rating` 1-5, `priority`, `status`, `assigned_to`, `resolution_summary`, `corrective_action`, `tracking_token_hash`, `resolved_at`, timestamps |
| `complaint_images` | image metadata only | `complaint_id`, `storage_path`, `file_name`, `content_type`, `file_size`, `uploaded_by` |
| `complaint_status_history` | every status change (public remarks) | `previous_status`, `new_status`, `remarks`, `changed_by` |
| `complaint_notes` | **internal** investigation remarks (admins only) | `note`, `created_by` |
| `quality_audits` | vendor audits | vendor/station/product, `audit_date`, hygiene/packaging/quality scores (0-10), `remarks`, `corrective_action`, `audit_status`, `auditor_id` |
| `audit_logs` | important admin actions | `actor_id`, `action`, `entity_type`, `entity_id`, `details` (JSON) |
| `email_notifications` | every email attempt | `complaint_id`, `notification_type`, `recipient_email`, `status` (`pending`/`sent`/`failed`), `provider_response`, `error_message`, `sent_at` |
| `submission_attempts` | rate limiting (hashed IPs only) | `ip_hash`, `kind`, `created_at` |

**Statuses:** `submitted`, `under_review`, `assigned`, `investigation_in_progress`, `resolved`, `rejected`, `closed`.
**Categories:** `poor_quality`, `contamination`, `unhygienic_packaging`, `foreign_object`, `spoiled_expired`, `taste_smell`, `incorrect_item`, `other`.

**Automatic behaviour (triggers and functions):**
- Complaint reference `RF-YYYY-NNNNNN` comes from a PostgreSQL **sequence**, so two complaints submitted at the same moment never get the same number.
- Priority is set automatically: contamination, foreign object or spoiled food is *high* (*critical* if rated 1 star).
- Every status change is written to `complaint_status_history` by a trigger.
- Package and audit changes are written to `audit_logs` by triggers. Complaint actions are logged by the admin functions and Edge Functions.
- Complaints **cannot be deleted** (a trigger blocks it). Use *Rejected* or *Closed*.
- A unique partial index allows only one `pending`/`sent` resolution email per complaint, which prevents duplicates.
- Public functions: `get_package_by_token()`, `track_complaint()`. Admin functions: `admin_update_complaint()`, `admin_add_complaint_note()`, `admin_resolve_complaint()`. Each checks `is_admin()`.

---

## Security design

- **Row Level Security is enabled on every table.** Guests (`anon`) have **no direct table access**. They can only call the two safe public functions and the guest Edge Function.
- **Vendors** can read, create and edit only packages whose `vendor_name` equals their own (RLS), cannot activate or deactivate packages, and have no access to complaints, images, notes or logs (only per-package counts via a safe function).
- **Passengers** can read only their own profile and their own complaints (and their history). They cannot read images, notes, audit logs, packages or other passengers' data.
- **Admins** are identified by `profiles.role = 'admin'`. Routes are protected in Next.js (`RequireRole.jsx`, used by `app/(admin)/layout.jsx`), **and** in the database (`is_admin()` in every policy and admin function), **and** in the Edge Functions (role check before anything happens). Hiding a page is never the only protection.
- **Package tokens** are random (18 random bytes). The server always looks the package up from the token. The browser never sends a trusted package ID.
- **Tracking:** a 32-byte random tracking token is shown once to the passenger. Only its **SHA-256 hash** is stored. Tracking needs the reference **plus** the token or the original email, so a guessed reference alone reveals nothing.
- **Emails** go only to the `passenger_email` stored in the complaint. No email address is ever accepted from the browser.
- **Secrets:** the frontend uses only the publishable key. The service-role key and the EmailJS private key exist only inside Supabase Edge Functions.
- **Anti-spam:** per-IP rate limits (10 complaints/hour and 30 upload preparations/hour per IP), a hidden honeypot field, a minimum time to fill in the form, duplicate-complaint detection, and file content checks.

---

## Project structure

```
railfood-platform/
├─ package.json, package-lock.json, next.config.mjs, jsconfig.json, tailwind.config.js, postcss.config.js
├─ .env.example                      ← copy to .env (frontend settings)
├─ public/                           ← favicon; film/ = landing film frames (sd, hd, qhd)
├─ email-templates/                  ← EmailJS HTML + text templates
├─ scripts/                          ← check-no-typescript.js, build-all-in-one-sql.js
├─ supabase/
│  ├─ config.toml                    ← CLI config (functions use verify_jwt = false)
│  ├─ migrations/                    ← 7 SQL migrations (run in order)
│  ├─ reset_database.sql             ← OPTIONAL: delete everything and start fresh
│  ├─ all_in_one_setup.sql           ← all migrations in one file
│  ├─ seed.sql                       ← optional demo data
│  └─ functions/
│     ├─ .env.example                ← Edge Function secrets template
│     ├─ _shared/                    ← cors, auth, validation, rate limit, EmailJS sender
│     ├─ submit-guest-complaint/index.js
│     ├─ resolve-complaint/index.js
│     ├─ send-resolution-email/index.js
│     └─ retry-resolution-email/index.js
└─ src/
   ├─ app/                           ← Next.js App Router: one folder per URL, each page.jsx just renders a view
   │  ├─ layout.jsx, providers.jsx   ← <html>, font, AuthProvider, toasts
   │  ├─ (public)/                   ← public site (navbar + footer); (account)/ and (vendor-portal)/ add login guards
   │  ├─ (admin)/admin/              ← admin panel (RequireRole guard + AdminLayout)
   │  ├─ (landing)/page.jsx          ← / : the scroll film landing page
   │  └─ not-found.jsx
   ├─ lib/supabaseClient.js          ← the ONE Supabase client
   ├─ lib/edgeFunctions.js           ← calls Edge Functions with friendly errors
   ├─ context/AuthContext.jsx        ← optional login state + admin role
   ├─ routes/RequireRole.jsx         ← one client-side guard (login / admin / vendor) used by app/ layouts
   ├─ services/                      ← complaint, foodPackage, audit, storage, email, auth services
   ├─ utils/                         ← validators (zod), qrUtils, constants, formatters, dashboardStats
   ├─ hooks/hooks.js                 ← useAsync, useDebounce, useDocumentTitle
   ├─ components/
   │  ├─ common/                     ← Button, Input/Select/Textarea, Modal, ConfirmDialog, Loading, Badges, EmptyState, ErrorMessage, Pagination
   │  ├─ layout/                     ← Navbar, Footer, PublicLayout, AdminLayout
   │  ├─ dashboard/                  ← StatCard, ChartCard, Charts (Recharts)
   │  ├─ complaints/                 ← ComplaintTable, ComplaintFilters, ImageGallery, StatusTimeline, PackageInfoCard
   │  ├─ qr/                         ← QRScanner, QRCodeDisplay
   │  ├─ landing/LandingExperience.jsx ← scroll film (draws public/film frames on a canvas)
   │  └─ forms/                      ← ImageUpload, StarRating, PackageForm, AuditForm
   ├─ views/public/                  ← Home, ScanQR, FeedbackForm, ComplaintConfirmation, TrackComplaint, NotFound, Unauthorized
   ├─ views/auth/                    ← Login (passenger / admin / vendor), UserRegister, AuthCard
   ├─ views/user/                    ← UserDashboard, Profile
   ├─ views/vendor/                  ← VendorDashboard, VendorCreatePackage, VendorPackageDetails
   ├─ views/admin/                   ← Vendors, AdminDashboard, ComplaintManagement, AdminComplaintDetails, FoodPackages, CreateFoodPackage, PackageDetails, QualityAudit, AuditDetails, AdminProfile
   └─ styles/index.css               ← Tailwind + shared styles
```

**Routes**

| URL | Page | Login |
|---|---|---|
| `/` | Scroll film intro (train arrives, camera boards it, the meal card's logo opens up) | no |
| `/home` | Main website (landing content, features, how it works) | no |
| `/scan` | QR scanner / manual code | no |
| `/feedback?token=…` | Complaint form | no |
| `/complaint/confirmation` | Confirmation | no |
| `/track` | Track complaint | no |
| `/login`, `/register` | Optional passenger account | no |
| `/dashboard`, `/profile` | Passenger area | passenger |
| `/vendor/login` | Vendor login | no |
| `/vendor`, `/vendor/packages/new`, `/vendor/packages/:id` | Vendor portal (packages + QR codes) | vendor |
| `/admin/login` | Admin login | no |
| `/admin`, `/admin/complaints`, `/admin/complaints/:id`, `/admin/packages`, `/admin/packages/new`, `/admin/packages/:id`, `/admin/audits`, `/admin/audits/:id`, `/admin/vendors`, `/admin/profile` | Admin panel | admin |

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "permission denied for table …" | Your project needs the table GRANTs. Run `supabase/migrations/20261125000007_table_grants.sql` in the SQL Editor (it is also inside `all_in_one_setup.sql`). |
| Yellow bar "Supabase is not configured" | `.env` is missing or wrong. Do Step 8 and restart `npm run dev`. |
| `'npm' is not recognized` | Reinstall Node.js LTS and reopen the terminal. |
| Complaint form says "Invalid QR code" for a demo token | `seed.sql` was not run, or `.env` points to another project. |
| "Could not reach the submit-guest-complaint service" | The Edge Functions are not deployed (Step 12). |
| Submitting returns 401 "Invalid JWT" | The function was deployed without `--no-verify-jwt`. Deploy it again with the flag. |
| Admin login says "does not have administrator access" | Run the `update public.profiles set role = 'admin'…` SQL from Step 6. |
| "Email not confirmed" when logging in | Confirm the email, or turn off *Confirm email* (Step 6 tip), or create the user with *Auto Confirm User*. |
| Email status *Failed*: "API calls are disabled for non-browser applications" | EmailJS → Account → Security → allow non-browser applications (Step 7.5). |
| Email status *Failed*: "EmailJS is not configured" | Add the `EMAILJS_*` secrets (Step 7.6). |
| QR code does not open on the phone | It points to `localhost`. See [Scanning QR codes with a phone](#scanning-qr-codes-with-a-phone). |
| Vendor login says "not a registered vendor" | Give the account vendor access in **Admin → Vendors** (Step 6). |
| "Could not check administrator access: No profile row…" | Run `all_in_one_setup.sql` again. It creates missing profiles for existing users. |
| Camera does not start on a phone | Browsers only allow the camera on `https://` or `localhost`. Use the phone's own camera app to scan the QR code (it opens the link directly), or use **Scan from photo**. |
| Phone cannot open `http://192.168…:5173` | Same Wi-Fi? Allow Node.js through Windows Firewall. Is `NEXT_PUBLIC_APP_URL` set to your PC's IP? |

---

## What was tested

The developer verified the following before packaging:

- ✅ `npm install`, `npm run build` and `npm run check:no-ts` succeed. `npm run dev:https` starts an HTTPS server.
- ✅ The SQL was run on a local **PostgreSQL 16** database that, like new Supabase projects, gives **no automatic table permissions**. The original "permission denied for table complaints" error was reproduced there, and the final scripts were confirmed to fix it. Tests covered:
  - a fresh install;
  - an upgrade on top of the older version;
  - running it twice;
  - `reset_database.sql` followed by a rebuild.

  Tested in that database:
  - passengers see only their own complaint and profile;
  - admins can list, update and resolve complaints, add notes, create packages and audits, and assign or remove vendors;
  - vendors see and create only their own packages, cannot use another vendor's name, cannot activate or deactivate packages, and see 0 complaints, images or logs;
  - guests have no table access, but package lookup and tracking work;
  - the Edge Function resolve path records the admin as the actor, and non-admins and repeat resolves are refused;
  - self-promotion to admin or vendor is blocked;
  - complaints cannot be deleted;
  - duplicate emails are blocked.
- ✅ The Edge Function email logic (22 checks) was run with **Deno** against mocked EmailJS responses: the payload and template parameters, duplicate prevention, failure and retry, missing configuration, and test mode. All four functions' imports resolve.
- ✅ The React app was run in Chromium (phone and desktop sizes) with mocked Supabase responses. Tested in the browser:
  - the full passenger flow (form, validation, image checks, upload progress, single submission, confirmation, tracking);
  - the invalid, deactivated and missing token screens;
  - all admin pages, including Vendors;
  - the vendor portal (vendor name locked, package created, QR code shown);
  - role blocking (guest → admin, vendor → admin, passenger → vendor);
  - QR links use the PC's Wi-Fi address when the site is opened through it, and the localhost warning appears otherwise.

**Not tested** (needs your accounts): a live Supabase project, real image uploads to Supabase Storage, deployed Edge Functions, scanning with a physical phone, and **real email delivery through EmailJS**. Follow Step 13 and [Scanning QR codes with a phone](#scanning-qr-codes-with-a-phone).

---

*RailFood is a college project for demonstration. It is not an official Indian Railways service.*
