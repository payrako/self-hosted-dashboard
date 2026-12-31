# Payrako Console

[Install Payrako on a VPS](https://github.com/payrako/self-hosted#quick-start) · [Guide en français](https://github.com/payrako/self-hosted/blob/main/docs/fr.md) · [Apache-2.0](LICENSE)

Next.js, TypeScript, TanStack Query and Recharts. The shared @payrako/ui library provides shadcn/ui components based on Radix and Tailwind. Use payrako/self-hosted for the full stack and payrako/self-hosted-core docs/architecture for contract decisions.

Use Node 24 and pnpm 11.20.0. Run `pnpm install --frozen-lockfile --ignore-scripts`, `pnpm lint`, `pnpm typecheck`, `pnpm build`. For dev, set API_ORIGIN, API_KEY, CHECKOUT_ORIGIN and a separate DASHBOARD_PASSWORD (at least 32 characters) on the server. Run `pnpm dev --port 4601`. Keep API secrets off the client. The password-only login opens the historical demo when the email field is empty. Use SECURE_COOKIE=true on HTTPS.

## Individual accounts

Choose Create account, request a code with a synthetic address and run `sh local.sh code` in the deploy checkout. Enter the same address there. The code is valid for 15 minutes. After verification create an organization with its first merchant or accept an invitation. From Settings change organization and merchant profiles, assign roles, review history or manage sessions, a TOTP authenticator and backup codes. Permissions come from the [access API](https://github.com/payrako/self-hosted-core/blob/main/docs/ACCESS.md). Personal sessions cannot open the isolated Jèko merchant trial.

To refresh the access types copy the matching core contract into access.json and run `pnpm exec openapi-typescript access.json -o src/access-api.ts` followed by `pnpm exec prettier --write src/access-api.ts`. CI checks reproducibility.

### Choose an environment

Sign in with an individual account. Choose a merchant, then use **Sandbox → Production → Open production** in the header. Check the merchant and organization in the confirmation. Use **Production → Sandbox → Open Sandbox** to return. The production option is available to eligible owners and administrators on an installation with the private live service. Other users can review the requirements. The password-only demo stays in Sandbox.

The choice covers all pages for that merchant and session. It survives a reload and changing merchants. Signing in again starts in Sandbox. Organization, profile and security settings remain shared. Changing modes discards open forms and one-time key displays. Any other tab for that session and merchant must refresh before continuing. A URL can select a page but cannot grant access or switch modes.

Both environments share the navigation, overview, analytics, payment table, detail drawer and processor catalog. Production reads confirmed collections by currency and UTC date over 7, 14, 30 or 90 days. Gross amounts exclude fees and refund adjustments. Pending, unresolved and authorization-only payments are excluded from the success rate. Search Payments by ID or order reference. Refunds and Recurring payments open filtered lists with links to their management tools. Open Reconciliation for delivery and bank evidence. The private console reads the production ledger through POST /v1/live/operations with a merchant and environment binding. This read never calls a provider. Simulation-only actions stay in Sandbox. An existing integration, subscription or payment link continues to use its original credentials.

Use the dashboard with core migration 025 and the [matching personal access contract](https://github.com/payrako/self-hosted-core/blob/main/docs/ACCESS.md#merchant-environments). For a local verification, use the isolated transport in payrako/self-hosted.

### Merchant integrations

In a personal workspace, owners and administrators use Developers for API keys, PSP vault and change history. Each operation carries the selected merchant and expected person. The server validates the personal session, membership, password and, when enabled, second factor. A fresh API secret is handed to the administrator only during issuance or rotation. The disclosure is not a query result and closes after two minutes. Keep it in server-side secret storage. Provider credentials are write-only from the console. Checks on test credentials are local. The /jeko trial stays separate.

Choose Production before following the live workflows in this guide. Each real-money entry opens a dedicated merchant view under Developers or Connectors. It uses the [live contract](https://github.com/payrako/self-hosted-core/blob/main/contracts/0.1.0/live.json) through a server-only same-origin proxy with its own intent header. Provider discovery and verification contact Jèko, Stripe or Adyen. [Hosted collections](https://github.com/payrako/self-hosted-core/blob/main/docs/HOSTED-COLLECTIONS.md) accept EUR and USD. Adyen authorisation is distinct from capture. The live tabs are live, live-stripe and live-adyen. Only a confirmed review can initiate a collection. Personal access, dashboard origin checks and explicit live activation are required. No API key goes in browser storage. The inbound webhook relay forwards only bounded raw bytes and signature headers to the fixed private service. Do not expose the local dashboard publicly.

In Production, open Routing to simulate, publish or restore merchant policies, create routed links and review decisions. The [live guide](https://github.com/payrako/self-hosted-core/blob/main/docs/LIVE-ROUTING.md) describes eligibility and failover. Publication and payment confirmation use separate step-up prompts. Existing manual and test flows remain accessible.

Copy the matching live contract to live.json and run `pnpm exec openapi-typescript live.json -o src/live-api.ts` followed by `pnpm exec prettier --write src/live-api.ts`.

Use the matching [core contract](https://github.com/payrako/self-hosted-core/blob/main/contracts/0.1.0/credentials.json) as credentials.json. Regenerate with `pnpm exec openapi-typescript credentials.json -o src/credentials-api.ts` then `pnpm exec prettier --write src/credentials-api.ts`. Test with the account and credentials flags in deploy on a separate sandbox.

Dashboard periods use UTC. Volume is gross successful payments, splits, recurring charges and captures in one currency. Refunds are separate operations. Conversion uses finalized successful and failed operations. The preview charts can be tested with the optional history fixture. Search by UUID prefix. Select rows to narrow CSV export. Use the theme toggle to switch between dark and light.

The versioned API snapshot generates src/api.ts via `pnpm exec openapi-typescript openapi.json --default-non-nullable false -o src/api.ts` then format. Never hand-edit generated types. Pin the same UI tarball as checkout in vendor/. Run the desktop, mobile and accessibility suite in deploy before promoting any UI release.

The Activity page shows recent webhook statuses and reconciliation findings. Delivery retries use the original event ID. For a manual capture, choose Manual when creating a payment. After authorization, the inspector offers capture or cancellation of the remainder. The server rechecks all reservations. Use the latest private 0.1.0 core snapshot with the activity and actions fields.

## Working with the console

Choose **English** or **Français** on the sign-in screen. Change languages from the account menu in the console. The merchant trial has its own language control. The interface preference is separate from each checkout’s default language, the invoice language and the language selected for each alert channel.

Before an account has a language preference, access emails include French and English instructions with one verification code. The local sandbox uses `sh local.sh code` instead of sending an email.

Start with [the interface audit and seven journey maps](DESIGN.md). Use Command or Control + K to navigate by section or UUID prefix. The active section is in the fragment. A detail sheet keeps the ledger and cursor in place. Sorting and CSV selection apply to the loaded page. The report uses UTC calendar days. The operation endpoint accepts rolling 1, 7, 30 or 90 day filters. A 14-day chart therefore opens provider history without a date filter. The ledger includes other operation kinds.

Guide progress and the last simulated payment ID stay in local browser storage scoped to the current workspace. A routing draft stays in session storage. Restore it by importing the recovered JSON, review the preview and use the current version to publish. Only the original server policy controls the routing of existing transactions. Amounts are entered in minor units and reviewed in display currency. An unknown outcome must be reconciled before considering another transaction.

The historical demo and personal workspaces stay separate. Sandbox routing cannot send a live payment. Server credentials stay outside the client. Providers depend on the active sandbox catalog. No payment method, provider latency or HTTP response data is inferred. Keep the 0.9.0 archive aligned with checkout. The shared PaymentLogo registry supplies local marks for processors and payment methods alongside text labels. Only show card networks present in the payment data. Verify with the browser suite in payrako/self-hosted.

## Sandbox processor discovery

The console reads the capability matrix from the authenticated API. The routing editor, payment filters, comparisons and CSV exports use its provider IDs. A connected account must be included in a published rule before it can receive new payments. The standard pair retains the v1 weight slider. An extended policy can assign integer shares totaling 100. Adding or removing a processor resets explicit shares. See the [connector guide](https://github.com/payrako/self-hosted-core/blob/main/docs/CONNECTORS.md).

## Direct payments

With the [local Jèko adapter](https://github.com/payrako/self-hosted-core/blob/main/docs/JEKO.md) installed, connect Jèko, add it to the routing order and publish the tested rule. Choose Payments → New operation → Jèko · Direct payment. Enter a fictitious Ivorian mobile number such as `+2250700000000`. The API supplies the permitted operators, phone format and XOF currency. Orange, Wave and Djamo open the local operator simulator. MTN and Moov complete the USSD simulation in place. Only a confirmed status in the inspector means the payment succeeded. No PIN or live credential is needed.

## Optional Jèko merchant test

See [merchant setup and safeguards](https://github.com/payrako/self-hosted-core/blob/main/docs/JEKO-MERCHANT.md). After opting in on the deploy side, go to Connectors → Jèko merchant account or [open the separate local screen](http://127.0.0.1:4601/jeko). This screen can collect real money. Never enter a key in a sandbox dialog. Only use a trusted computer with a private dashboard password.

The browser posts to a same-origin handler with a signed session. The server checks the loopback host, origin, request type and intent header. Saving or removing credentials and confirming payment require password verification. No key goes to browser storage or the sandbox API. The browser only receives store metadata, one-time tickets and a receipt. Real collections are excluded from the sandbox history. Use the status button after the indicated delay and consult Jèko Business for records. No public deployment is supported.

## Live reconciliation

In Production, open Reconciliation with a personal manager account. The optional live service uses the [webhook and reconciliation guide](https://github.com/payrako/self-hosted-core/blob/main/docs/LIVE-WEBHOOKS.md). Search the exact order reference or filter by PSP, open status, discrepancy or delivery failure. Changes to a merchant’s notification endpoint require fresh authentication. Save its one-time signing key on the receiving server before sending the test. No public URL is provisioned by the dashboard.

## Bank payouts

Open **Reconciliation → Bank payouts** as a merchant owner or administrator. The [settlement guide](https://github.com/payrako/self-hosted-core/blob/main/docs/BANK-SETTLEMENTS.md) covers CSV templates, import limits, contracts, links, corrections and audit. Use the optional live process and migrations through 015. Only confirmed collections on the original provider account qualify. The local demo login has no access to live evidence.

Files stay in the import dialog until preview. The server stores normalized records on explicit confirmation. Keep statement text, reauthentication and downloaded reports outside client caches, analytics and logs. The signed-in account and merchant scope the query keys. The console uses the generated live API types.

## Scheduled reads

Open **Reconciliation → Bank payouts → Sync sources**. The [source guide](https://github.com/payrako/self-hosted-core/blob/main/docs/STATEMENT-SYNC.md) covers direct Qonto, Stripe and Adyen reads, the gateway contract and recovery. The default interval is one hour. The first read starts automatically after consent and fresh authentication. Verify the first result in the journal. Credentials are write-only. A merchant change clears the open dialog, and the query stores only scoped metadata. Disconnecting a source retains the history and previously imported evidence.

## Cases and alerts

Open **Reconciliation → Live reconciliation → Cases and alerts** or the notification bell with a personal owner or administrator session. The [operator guide](https://github.com/payrako/self-hosted-core/blob/main/docs/DISCREPANCIES.md) covers grace periods, priority, assignment, deferral, exception acceptance and retrying alerts. The inbox is scoped to the selected merchant. Read markers are personal. Changes to evidence or delivery rules require a fresh review. External notifications are disabled by default.

## Email and SMS alerts

Open **Reconciliation → Cases and alerts → Email and SMS** as an owner or administrator of the selected merchant. Choose Resend (default) or Brevo for email. Choose Twilio, Brevo or Djosend for SMS. The [operator guide](https://github.com/payrako/self-hosted-core/blob/main/docs/NOTIFICATIONS.md) covers credentials, opt-in, limits and rollback. A confirmed code request or test can incur real charges. The bell links directly to unreviewed failures. Application login and recovery keep their existing mail configuration.

## Delivery tracking

Use **Set up tracking** on a verified email or SMS channel. [Provider instructions](https://github.com/payrako/self-hosted-core/blob/main/docs/ALERT-DELIVERY.md) cover HTTPS, dedicated secrets, events and testing. The live process supplies the callback origin when configured. The dashboard forwards original request bytes through a dedicated route with a fixed internal destination. It never sends a console session to the provider. The log shows provider acceptance separately from delivery and flags late or conflicting reports for review.

## Merchant payment API

Developers → Live API is scoped to the selected merchant. The personal, same-origin proxy only handles grant administration. Issuance, rotation, edits and limits require an approved merchant and a second factor. The server key is shown once. Revoke access even during a pause. Examples in the integration panel never send payments. They use a separate operator-provided HTTPS origin.

Serve the pinned merchant.json at /merchant.json. Keep it byte-identical to the [server contract](https://github.com/payrako/self-hosted-core/blob/main/contracts/0.1.0/merchant.json). The private snapshot and commands are generated from live.json. See the [activation guide](https://github.com/payrako/self-hosted-core/blob/main/docs/MERCHANT-API.md).

## Checkout studio

Developers → Checkout opens the per-merchant editor at `#developers?status=checkout` for owners and administrators. Choose a display name, raster logo, accent color, default language, theme, eligible methods and 5–30 minute lifetime. The local preview uses the payer components and sends no payment. Save a disabled profile with MFA even if live admission is off. Publishing and closing links require a new proof. Disabling checkout cancels open links. The eight most recent sessions show the payment status independently of the session. Refresh to fetch new outcomes. See [operator setup](https://github.com/payrako/self-hosted-core/blob/main/docs/CHECKOUT.md).

## Live refunds

Owners and administrators open Developers → Refunds at `#developers?status=refunds`. The sandbox Refunds page and Live reconciliation link to this view. New commands require operator approval, merchant activation and a second factor. Review the processor account, order, reason, amount and remaining balance before confirming. The journal tracks API and personal requests and can filter by payment. Grant Refunds separately in Live API. Use the [runbook](https://github.com/payrako/self-hosted-core/blob/main/docs/REFUNDS.md) for evidence, event subscriptions, limitations and recovery.

## Live disputes

Open **Developers → Disputes** with a personal merchant manager account. Core migration 020, signed webhooks and original PSP credentials are required. Tracking remains available when responses are off. Review the [processor runbook](https://github.com/payrako/self-hosted-core/blob/main/docs/DISPUTES.md) before enabling responses. Confirm real decisions with a password, second factor and explicit consent. An unresolved submission must be checked at the processor. Never submit a separate refund for the same chargeback.

## Live subscriptions

Open **Developers → Subscriptions** or follow the live action in Recurring payments. A personal merchant manager with MFA can opt in, issue a private approval link, filter by exact reference or status, inspect payments and history, pause, resume or cancel. The link grants cancellation access. Only send it privately to the payer. The console requests fresh proof before displaying it again. Access through the server API requires a dedicated Subscriptions permission. Follow [the operator guide](https://github.com/payrako/self-hosted-core/blob/main/docs/SUBSCRIPTIONS.md). The payer must approve each Jèko installment.

## Billing

Under **Developers → Billing**, configure the legal profile and optionally one verified reminder sender. Publish a product and immutable prices. Create agreements from a supported price and give the private URL to the intended customer. Propose changes under Agreements. The customer confirms on the original private link. Invoices support exact-reference search, status filters, pagination, breakdown, PDF and reminder status. See the [operator guide](https://github.com/payrako/self-hosted-core/blob/main/docs/BILLING.md) for the disabled-by-default gates and the scope of the tax calculation.

## Country taxes and credit notes

Use core migration 023 with matching live and payer contracts. In Developers → Billing, a manager with MFA can publish or disable country/category rules, compose a basket from compatible plans and review a server preview before enrollment. Invoice detail separates original gross, outstanding amount, corrections and PDFs. A partial credit reduces only the selected cycle. Full pre-payment reversal requires explicit agreement closure. Post-payment documents can be issued alone or with an automatic refund. See the [operator guide](https://github.com/payrako/self-hosted-core/blob/main/docs/FISCAL.md). The credentials editor requires billing before granting fiscal writes.

## Credit note settlement

Review the original payment and any external settlement. In a paid invoice, **Issue credit note** → **Refund automatically** returns the approved amount through the original eligible account. Enable the merchant in both Billing and Refunds first. A later refund from the same invoice uses the existing document. Review attempts on the note and in the refund journal. Only a failed or reversed attempt can be retried after verification and new approval. Follow the [runbook](https://github.com/payrako/self-hosted-core/blob/main/docs/CREDIT-REFUNDS.md).

## Refund reconciliation

Run the matching optional live service after migration 024. In Reconciliation → Bank payouts → Refunds, choose the UTC month and currency and filter by provider or an exact reference. Use References for identifiers and View payout to inspect associated evidence. Refund history and paid invoice credits link to the same projection. Manual bank associations are labelled. The detail CSV includes debit and credit note references.

Under Discrepancies and alerts, enable the optional refund watch after updating downstream webhook consumers. Live API keys can grant read access to reconciliation independently of financial permissions. Existing keys and the sandbox are unchanged. See the [operations guide](https://github.com/payrako/self-hosted-core/blob/main/docs/RETURN-RECONCILIATION.md).

## Third-party notices

The versioned UI package includes the [shadcn/ui license](notices/shadcn.md). [Payment marks](notices/payment-marks.md) belong to their owners and are excluded from the project license.
