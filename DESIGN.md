# Merchant console design brief and audit

## Baseline

The App Router serves / and /openapi.json. A single client shell switches six numbered views without deep links. The isolated checkout serves / with a short-lived token. The UI archive supplies eleven shadcn primitives. The console repeats formatting and uses 39 literal color values in 1,800 lines of overlapping CSS, with separate late dark-mode overrides. The primary list loses filters on navigation, exports an ambiguous selection, and hides data on narrow screens. The overview mixes four sparklines, a donut and an area chart without incident actions. API failures dismiss a filled form. A manual review is visually confused with failure.

Keep the supplied table reference's slim navigation, quiet row separators, selection and master-detail. Replace the dense dark canvas with calm paper surfaces. Give period comparisons a common axis. Keep keyboard and focus behavior from the existing shadcn components. Show the current merchant once, explicitly indicate local simulation and avoid invented project names or unrelated settings.

## Journeys before layout

| Entry and objective | Decision | Failure or boundary | Outcome and next step |
|---|---|---|---|
| Local sign-in → guide | Review fixed demo scope, server-side key instructions and active simulators | Missing password, expired session or disconnected PSP | Resume local checklist, create a simulation, open the result and integration docs |
| Connectors → capabilities | Filter by operation and available capability, select simulator | No NovaSend, country, method or credentials contract | Confirm connection state, then open routing |
| Routing → visual draft | Select priority or metric, currency overrides and fallback | Invalid JSON, disconnected provider, stale version | Simulate on server, review before publishing or restore version |
| Search or ledger → detail | Filter, sort current page, inspect attempts and events | Missing fields, uncertain outcome, exceeded reservation | Keep context, act only on server actions, confirm amount and inspect child |
| Environment → readiness | Review configured accounts, policies and delivery status | Production is locked in core, secrets are server only | Check prerequisites without submitting credentials |
| Activity → event | Inspect event and request data actually returned by operation detail | No HTTP status, destination editor or response body in v1 | Confirm redelivery only for dead events, inspect original transaction |
| Overview → incident | Follow uncertain results, failed deliveries or recorded discrepancies | No measured latency, health or payment method stats | Inspect scoped data and reconcile without resending payments |

## Navigation and design contract

Use named hash destinations for browser history without expanding the API. Separate reporting, payments, orchestration and developer tools. Use the same data screen for operation subsets and the same journal for webhooks and reviews. Keep a single sandbox context and direct links to the exact screens in a command palette. On mobile, use an overlay menu, responsive lists, compact controls and full-screen details.

The reporting canvas is a single monetary story. Select a metric to compare UTC periods in one currency. A complementary column explains the processor split and links to action queues. The primary action starts a simulation. The ledger prioritizes traceability and right-aligned amounts. Loading, empty, retry, stale status, read-only and uncertain outcomes need explicit text. Avoid invented health scores, decorative metrics, floating shadows on static surfaces, raw secrets or fake switches.

## Payrako UI 0.7.1

Use the shared local PaymentLogo registry for merchant connections, processor identities, method choices and receipts. Keep the icon alone inside the circle. Pair it with an adjacent text label and the correct test or real-money label. A logo identifies the processor or method supplied by the contract. It conveys no connection status or payment outcome. A hosted payment page does not identify the payer's card network. Keep the neutral card icon until that information is available.

The reference uses a white rail, a single row of four summaries and an add action, a hatched stepped plot, a contextual panel and a full-width activity table. Preserve those relationships with flexible dimensions. The application replaces bank balances, FX and marketing actions with payment metrics, processor status and the current sandbox project. Use the identity from @payrako/ui. Its offline gallery is the component reference.

Use Urbanist Variable, tabular amounts, compact Lucide outlines and the shared four-pixel scale. Keep the active navigation row neutral. Pair lime with dark ink for actions, and deep green with emerald for data. Light-theme text on the primary action has a 10.47 to 1 contrast ratio at rest and remains above 7 to 1 when pressed. Distinguish status in words and preserve the shield for unknown outcomes.

The desktop rail contains the searchable menu, an expandable orchestration branch and settings. At tablet widths a keyboard-accessible drawer replaces the rail. Mobile transaction summaries use two columns, with full details one tap away. The overview has an independent search by transaction ID and rolling period. The incident menu opens the same query as the corresponding journal filter. Offline writes fail immediately to avoid dispatching an old intent after reconnection.

## Reading the charts

The main chart uses daily API aggregates for the selected currency and UTC period. Thirty days are shown in five six-day groups. The seven and fourteen day views use seven groups. Dates on narrow screens are group starts. Focus, tap or hover for the whole interval, exact amount and comparison. Recompute rates from counts, never by averaging the daily rates. Analytics retains the daily line comparison, donut, table and CSV. Amounts remain integer minor units through aggregation and formatting. Only chart geometry and ratios are converted to floating point. Processor performance uses a separate window of up to 50 recent operations in that currency. Only completed collections with a documented outcome and processor are attributed. Connected simulators are not a measure of latency or uptime. Always label missing telemetry.

Notifications and the activity log share one metrics query. Delivery filters are validated against supported statuses and travel with the URL. The timeline combines API events with the last twelve successful changes to routing and simulator connections in this tab's memory. Reloading loses the latter. This is an operational shortcut, not an audit trail.
## Live routing

Use shared controls and processor identities for both the policy and the ordered review. A visible draft marker distinguishes unsaved changes from the active policy version. Review freezes the full amount, merchant reference and approved accounts. The latest submission appears above the editor on all screen sizes. Link access and reconciliation stay with the selected provider. The simulator cannot create a live link.

## Live reconciliation

The live screen reuses the access layout, tabs, cards, badges, processor marks, controls and credential confirmation form. Interactive totals open scoped lists for the current merchant. The journal separates the payment state from incoming evidence, lookups and outgoing events. Review records an operator decision. Replay acts only on an exhausted notification. Keep these verbs distinct in both languages. The mobile layout places the list above the connection settings, wraps the tabs and keeps the order reference readable. The one-time signing key uses the same masked display and two-minute expiry as integration keys.

## Bank reconciliation

The month and currency apply to one merchant. The bank summary counts paired evidence. The status badge on a payout includes line, contract and timing checks. Show each discrepancy in words even on compact screens. Use the shared processor identity, tabs, forms, dialog, confirmation and status primitives. Preserve negotiated and reported fees side by side with tabular figures. A manual association requires an explicit explanation. The import path previews totals and unresolved references before requesting credentials.

The offline processor scenario in payrako/self-hosted exercises preview, import, reconciliation, CSV export, duplicate bank references, explicit linking, reversal and withdrawal. It checks accessibility and document overflow at narrow and wide sizes.

## Scheduled statement reads

Keep enrollment separate from manual file preview. Make the destination and read scope explicit before asking for a dedicated credential. Reuse the design system's cards, form controls, processor icons, dialog and text status badges. Distinguish the source schedule from the outcome of the latest read. An empty batch can be a healthy waiting state. Keep last successful read, next check, saved position, history and corrective actions visible on a phone. Source settings exclude changes to the host or account after enrollment. A change of destination requires fresh consent in a new connection.

Chromium tests in payrako/self-hosted exercise registration, automatic import, pause, frequency, resume, loss of provider access, key replacement, a repeated read and disconnect using offline transports. Scans include 320, 390, 768, 1024 and 1440 pixel widths.

## Cases and alerts

Keep live cases inside Reconciliation and show the active merchant. Count unread cases separately for each person. The bell points to unread cases and unsuccessful alerts. Use text, icons and the shared badge palette for status. Preserve original currencies, distinguish amount from variance, and avoid cross-currency totals. In compact containers stack the reference, issue, amount and priority. Keep actions and timeline reachable without horizontal scrolling.

The console reuses @payrako/ui cards, fields, buttons, badges, alerts, processor icons and dialogs. The investigation screen links back to the evidence owner and records a written reason for every decision. The Playwright workflow in payrako/self-hosted covers the policy form, filters, personal read status, assignment, signed alert delivery, resolution after recovery and accessibility from 320 to 1440 pixels.

## Alert channels

Use native grouped radios in the provider picker. The visible provider name labels the control. [Official site icons](src/app/credentials/notifications/logos/SOURCES.md) reuse the circular surface from @payrako/ui, remain decorative and load locally. Keep notification providers separate from payment brands. Reuse the same identity on channel rows, confirmation dialogs and history entries. On narrow screens, stack the choices and journal entries in reading order.

Changing providers remounts the credential fields to avoid reusing another provider's key. Show masked addresses only after enrollment. Separate recipient confirmation from account authentication. Show provider acceptance, uncertainty and review status as text. Reserve retry for definite failures.

## Delivery evidence

A verified channel shows the tracking setting and most recent matched report. Keep the provider identity in the setup dialog. Show the exact callback address, a copy action and the credential expected by that provider. Explain an unavailable origin before asking for any secret. The status cards filter the journal, and native disclosures let people inspect individual confirmations in context. Keep submission failures, provider delivery issues and reviewed incidents distinct. Color is always paired with text.

## Merchant server access

The Live API tab carries the real-money marker and reuses the grant editor, one-time secret dialog, masked key rows and scoped access history. The independent quota and limits controls show effective operator ceilings in XOF and EUR/USD cents. Examples switch between SDK and cURL without sending, preloading or storing a key. The mobile layout pairs the four access tabs and stacks limits, keys, history and examples. Switching environments resets pending dialogs.

## Merchant checkout

Use the Developers tab rail for the studio. The editor pairs the existing labelled controls, switches and MFA dialog with a sticky preview. On small screens the preview follows the form and the tab rail wraps. The explicit publication switch stays separate from local preview. A new revision cannot silently overwrite an older form. Session history never displays the payer secret or a phone number.

CheckoutSheet and PaymentChoices come from @payrako/ui 0.8.0 in both clients. The example order only previews the visual hierarchy, amount, identity, payment choices and primary action. The actual payer enters a phone number for XOF, grants consent and verifies the result on the dedicated payer origin. The primary foreground is computed from the selected color. Payment icons keep circular symbols with separate visible names.

## Refund review

Use the shared dialog, fields, payment icons, status badges, focus management and spacing tokens. Keep the payment list beside the current breakdown on desktop and above it on narrow screens. Text accompanies amounts and colors, including the reason an action is unavailable. Separate the editable amount from consent and identity proof. Returning to the draft retains only non-secret choices. Use integer minor units and show the exact remaining balance. Refresh the scoped journal after a command, never retry a write on a render or window focus.

## Dispute review

The case list pairs merchant-wide counters with a selected case, reported principal movement, response deadline, PSP state and a reverse timeline. A narrow layout stacks the detail below the queue. The review dialog fetches response requirements for the selected revision and uses the shared form controls and authentication step. Only non-sensitive query data enters the cache. A restart of the draft clears all files. An ambiguous response disables another decision. A provisional reversal explains the remaining refund hold.

## Subscriptions

The subscription center uses the shared tab, field, status badge, processor icon, copy, switch and dialog components. The list and selected agreement collapse to a single column on narrow surfaces. A separate review step freezes terms before MFA. Keep the private link out of search, history and query caches. Display the UTC due date and distinguish authorization from settlement. Do not present a missing mandate as a reason to collect twice.

## Billing

Reuse the UI package’s controls, dialogs, badges, payment logos, currency and date formatting. The catalog puts immutable prices under their parent product. Agreements separate the next amount from the approval action. The invoice list keeps search and filters next to a detail pane that stacks below the selected row on narrow screens. Dismissal unmounts the form and clears sensitive input. Query keys are scoped by person and merchant. Treat the private URL and the PDF as short-lived UI state. Show a provider acceptance separately from an uncertain reminder.

## Fiscal documents

Keep the tax register inside the Billing tabs. Filter by country and keep the version, basis and treatment together. A line editor pairs a plan and quantity with a category and included/excluded price selector. Show the authenticated server quote only for the exact current inputs. Use Payrako UI fields, cards, dialogs and buttons with labeled actions. Stack line controls on small screens. Keep original gross, corrected amount and amount due distinct. Require a reason and explicit confirmation of any agreement closure. Preserve direct access to each numbered PDF in both color schemes.

## Credit note settlement

Use the invoice detail, shared switch, original processor icon and a single gross amount. The opt-in starts off. Reset consent when an operator changes a line, selects the full credit, edits the reason or switches settlement mode. Keep the processor outcome distinct from the invoice's paid state. Present status in words alongside color and allow expanding the attempt history, copying its reference and downloading the same credit PDF. On narrow screens stack the amounts and wrap identifiers inside the card.

## Credit note and refund reconciliation

The bank ledger keeps its existing tabs, month selector, currency and provider controls. A refund row separates the requested amount from the signed processor debit and the bank's net payout. A payout can cover several refunds. The panel avoids a misleading sum of repeated bank amounts. A credit note without a refund has no payment timeline.

Each evidence list uses text and icons for state, a local provider mark, keyboard-operable reference disclosure, copy actions and the existing payout detail view. At narrow widths evidence stacks vertically. The live credit refund browser test covers pending and linked states, the return link, a bank credit in a separate reporting window, keyboard-accessible native controls, axe checks, dark theme and 320 / 375 px widths.

## French and English interface text

Keep both strings next to the state or action they describe. Use the existing `t(fr, en)` convention. Store error codes while a form is active so switching languages can translate the current error without submitting or clearing the form. Keep merchant names, provider product names, reference IDs, URLs and protocol fields unchanged.

| State or action | French | English |
| --- | --- | --- |
| Create a simulated transaction | Lancer la simulation | Run simulation |
| Send an existing webhook again | Renvoyer le webhook | Resend webhook |
| Credit against an unpaid invoice | Avoir déduit | Credit applied |
| Credit without an associated refund | Avoir sans remboursement lié | No linked refund |
| Outcome unknown | Statut inconnu | Status unknown |
| Refund absent from the available evidence | Débit non identifié | Debit not identified |
| Waiting for bank evidence | Versement à confirmer | Payout unconfirmed |
| Bank evidence reconciled | Rapproché | Matched |

Use the provider’s own response for the refund status and the batch evidence for reconciliation. An accepted request can still fail or be reversed. For bank matching, show the net amount declared for the payout. Use its payout date in the explanation and the posting date alongside the bank entry.

In the isolated deploy stack, `test/language.spec.mjs` covers sign-in, dashboard navigation and uncertain checkout outcomes. The account journeys exercise consent, organization setup, credit notes and bank matching. The merchant trial checks that switching languages keeps the payer number and selected operator.
