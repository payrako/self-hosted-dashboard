# Compatibility

Target Node 24 LTS and pnpm 11.20.0. The original API contract is 0.1.0. The billing release pairs @payrako/ui 0.8.0 with @payrako/node 0.7.0 and core migration 021. The first supported set is recorded in payrako/self-hosted release.json. Version each repository independently. Add a new contract version for breaking changes, preserve prior consumers during rollout, test mixed versions and document sunset dates before removal.
The optional live routing screen requires the version 0.1.0 live contract with /v1/live/routing and migration 009. Upgrade core first. Existing simulator rules and direct merchant collections remain independent.

The additive live monitor resource at `/v1/live/monitor` requires migration 010 and an upgraded live process. Install core before the dashboard and preserve the journal if rolling back. Existing live provider paths and the sandbox API are unchanged.

The additive POST endpoint `/v1/live/settlements` requires core migration 011. Upgrade the optional live service before enabling the new console. Keep the settlement tables and keys on rollback. The regular payment and webhook contracts remain compatible. New Stripe Checkout requests include PaymentIntent metadata for matching. Use verified references in the Payrako file format for historical sessions.

Statement sync adds `POST /v1/live/settlements/sources`, the settlement issue `source_changed` and the credit flag `changed`. Apply core migration 012 before upgrading the private live process and then the dashboard. Existing merchants start with no sources. Pause sources before rollback and keep the keyring and tables. Older settlement views cannot display amendments or exclude reversed credits. Keep the old live service offline until any affected evidence has been reviewed.

Reconciliation cases add `POST /v1/live/settlements/cases`. Apply migration 013 and upgrade the private live process before the dashboard. Payment-only receivers continue to work by default. Upgrade receivers to the combined SDK verifier before opting in to signed case events. Disable that subscription before downgrading a receiver. Preserve case journals, outstanding deliveries, read markers and keyrings across service rollback.

Merchant email and SMS add `POST /v1/live/settlements/notifications`. Apply migration 014 and upgrade the private live process before the dashboard. Channels start empty. Existing merchant webhooks, payment SDK and login mail remain independent. Before rollback pause the channels, check pending sends and keep the additive tables and live keyring.

Migration 015 adds optional delivery evidence. The private notification endpoint gains `track`, `untrack`, three history filters and additive read fields. The dashboard exposes `POST /hooks/alerts/{provider}/{channel}` separately from payment hooks. Upgrade the live service before the dashboard. Existing channels keep sending with tracking disabled. Disable tracking on every channel before downgrade.

## Hosted merchant checkout

Core migration 017 adds versioned profiles and session reservations. Apply the migration and upgrade every live writer before activating the merchant or payer routes. Earlier API clients retain their original endpoints. Both web applications pin @payrako/ui 0.8.0. The merchant SDK adds checkout in 0.3.0. For rollback stop admissions, cancel open sessions and reconcile submitted orders before restoring previous images. Keep both tables and all key generations.

## Referenced live refunds

Apply migration 018 before upgrading the live process and dashboard. Existing keys retain their permissions. A new refunds grant is independent of payments. Operator approval and merchant activation both default to off. Upgrade the receiver to verifyAllMerchantEvents before opting into refund.updated. Keep the schema, webhook verification and reconciliation workers until all in-flight operations and deliveries are resolved. The sandbox and payer contracts remain unchanged.

Apply migration 019 and replace all live writers and workers before enabling dispute responses. The console adds a private dispute resource. The merchant API adds four operations requiring an explicit disputes grant. Existing keys and payment, checkout and refund contracts retain their prior semantics. Use verifyMerchantWebhook from the Node SDK 0.5.0 before opting in to dispute.updated. Disable the subscription and drain deliveries before downgrading a receiver. Stop responses and refunds on a live rollback and retain dispute history, reservations, keyrings and delivery state. Older binaries cannot enforce the new refund holds.

## Live subscriptions

Apply 020 before updating all live processes, dashboard and checkout. Leave the operator list empty until verification. Existing keys keep their scopes. Subscription authority requires a separate grant. The hosted checkout and the new subscription link use different bearer prefixes and endpoints. Existing webhook parsers retain their event unions. Use the 0.6.0 verifier `verifySubscriptionWebhook` before opting in to subscription events. Reconcile reserved charges before rolling back. See the [runbook](https://github.com/payrako/self-hosted-core/blob/main/docs/SUBSCRIPTIONS.md).

## Catalog billing

Apply core 021 before starting the live process. Upgrade the dashboard, checkout and SDK before opting into billing. Old API keys receive no new grant. Ordinary subscriptions retain the old creation contract. Billing agreements also appear in subscription reads and signed events. A one-time plan has one cycle and no automatic mandate. Its internal monthly calendar has no renewal. The optional payer billing object discloses trial, price adjustment and invoice summaries. Keep the original payment and subscription handlers. Reconcile each invoice by reference and payment ID. Before rollback suspend admission and stop workers. Keep customer envelopes, numbering, invoices, signing secrets and live vault keys intact. Never run pre-021 scheduling code on enrolled catalog agreements.
