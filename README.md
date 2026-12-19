# OEM Engineering Services

The original public engineering services website and a role-based claim management portal, built with Next.js App Router, TypeScript, Tailwind CSS and MongoDB Atlas (Mongoose).

## Getting started

Use a supported Node.js LTS release that meets the Next.js and Mongoose engine requirements (Node 22 or newer) and npm.

1. Install dependencies.

   ```sh
   npm ci
   ```

2. Create a MongoDB Atlas cluster, a database user with access to the application database, and configure the Atlas network access list for the application host. Copy the database connection string into `MONGODB_URI`. Atlas replica sets support the transactions used by the application.

3. Copy `.env.example` to `.env.local` (merge into an existing local file, if present). Configure the MongoDB URI, application origin, SMTP host/port/credentials/from address and optional public contact email or Web3Forms access key. For production, set `APP_URL` to the public HTTPS origin, and keep the environment values in the hosting platform's secret store.

4. Set the initial administrator name, email and strong password in the environment. Run the one-time, authorized bootstrap command.

   ```sh
   npm run bootstrap:admin
   ```

   Remove the bootstrap password from your environment after the account is created. The command refuses to create another administrator if one already exists. Public registration creates client accounts only. The admin invites secretaries and surveyors through **People & accounts**. An emailed invitation sets their password and verifies their address.

5. Start the application.

   ```sh
   npm run dev
   ```

   Visit `http://localhost:3000` for the public website and `/account/login` for the management portal. Client registration is available at `/account/register`.

## Claim workflow

- Clients register as individuals or insurance companies, verify their email, submit requests, attach evidence and track progress.
- Secretaries register requests as claims, generate references, edit claim details and assign available surveyors.
- Surveyors start their assigned surveys, upload evidence, save findings drafts and submit findings for review.
- Admins start report review, edit and preview a draft, request corrections and approve the final report. Report versions and approval history are stored.
- Admins prepare an itemized GHS invoice, adjust services, taxes, dates and payment details, then finalize it. Payment status and amounts can be updated independently.
- Finalized PDFs can be previewed, downloaded and printed. The admin sends both PDFs to the client's email and records the SMTP delivery attempt. Successfully accepted email transitions the claim to **Report and Invoice Sent**. The admin can then mark the claim completed.
- All roles receive relevant in-app notifications. Notifications have unread counts, read states, timestamps and an email retry queue.

Status transitions and resource ownership are enforced in the API. Reports and invoices snapshot company and client data at finalization for consistent document generation. Approved reports and finalized invoices are available to the owning client via the portal.

## Configuration

The admin **Settings** screen controls company details, survey categories, standard service charges, report title and introductory/footer text, claim and invoice prefixes, default currency, tax, payment terms and payment instructions. The defaults use the service categories already present on the public website, GHS currency, zero tax and zero-day payment terms. Configure actual tax, terms, prices, payment details and report wording before issuing documents.

Email transport is required for account verification, password reset, staff invitations, notifications and document delivery. For the public enquiry form, configure either `WEB3FORMS_ACCESS_KEY` or `CONTACT_EMAIL` with SMTP. The existing Web3Forms integration is proxied through the server.

Notification emails run after relevant API responses and are recorded as pending, sending, sent or failed. Schedule an external job to retry failed/pending email notifications periodically:

```sh
curl -X POST https://your-domain.example/api/jobs/email \
  -H "Authorization: Bearer YOUR_JOB_SECRET"
```

Set `JOB_SECRET` to a strong random string. The admin may also process the queue from Notifications. Document email delivery success means the SMTP server accepted the recipient and message. Final mailbox delivery and bounce tracking require a provider-specific webhook integration.

## Architecture

- `src/app/(public)` and `src/PublicSite.tsx`: the existing public site, migrated to Next.js routes.
- `src/app/account`, `src/app/portal`: authentication pages and protected role-based portal.
- `src/components`: reusable form, navigation, dashboard, table, confirmation, notification and document UI.
- `src/lib`: shared domain rules, API client and portal types.
- `src/server/models.ts`: MongoDB collections, indexes and validation for users, clients, requests, claims, assignments, findings, reports, revisions, invoices, attachments, notifications, activity, settings, sessions, counters and delivery.
- `src/server/auth.ts`, `claims.ts`, `management.ts`, `uploads.ts`, `documents.ts`, `mail.ts`: services and business logic.
- `src/app/api/[...segments]/route.ts`: authenticated App Router route handlers.

Attachments are stored in private MongoDB records (PDF/JPEG/PNG/WebP, up to 8 MB per file, 50 per claim), served only through resource-authorized download endpoints. Ensure the Atlas backup, encryption, retention and access configuration meets the company's data policy. Use a trusted HTTPS deployment and configure production SMTP with TLS. For a high-volume deployment, a private object storage adapter and malware scanning can be added at the upload service boundary.

## Verification

```sh
npm run lint
npm run build
npm test
```

The lint command runs strict TypeScript checking. The test suite requires a successful build and uses an isolated temporary MongoDB replica set and local SMTP server (the first run may download MongoDB). It exercises registration, verification, staff invitations, login, role restrictions, claims, uploads, findings drafts, revisions, approval, invoice generation, PDF export, email delivery, notification read states, payment updates, completion and password reset. No live Atlas or real email recipient is used. For the optional desktop and mobile UI smoke tests, install the Playwright browser and enable the browser checks:

```sh
npx playwright install chromium
RUN_BROWSER_TESTS=1 npm test
```

To create a production server, run `npm run build` then `npm run start`. Deploy to a Node.js-capable Next.js hosting environment, not a static-file host.

## Public content

Existing company copy, images, partner logos, public navigation and enquiry form are retained. Confirm official branding, contact information, service availability, image licensing and privacy/retention wording with the company before public launch.
