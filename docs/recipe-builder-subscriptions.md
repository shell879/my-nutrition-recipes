# Recipe Builder subscriptions (proposal)

Status: proposal only. No code, data, or billing is built yet.

## Goal

Add a subscription level to Recipe Builder users. The first use is gating the AI features. Store roles (Owner, Editor, Viewer) stay separate from subscriptions.

## Principles

- Subscriptions are a property of the user, not of a store. A user's plan is stored on the user record.
- Store roles and plan are separate fields. Changing one never changes the other.
- Store roles decide who can read or write a store's data. The plan decides which features a user can use.
- Cloudflare Access stays the outer gate. Store Management stays a separate admin app.
- MyNutrition is out of scope. It shares nothing with Recipe Builder.

## Plan levels

Starting set (to confirm):

| Level | AI features | Notes |
|---|---|---|
| Free | Off | Default for every existing user. |
| Subscriber | On | Paid level. Name and price to be decided. |

The AI switch on the global recipe-name lookup (API Ninjas) is separate. It stays a global on/off setting until the plan check is added.

## Data

- User record gets a `plan` field, for example `plan: "free" | "subscriber"`, plus `planUpdatedAt`.
- Missing `plan` is treated as `free`. Existing users need no migration to keep working.
- Store records are not changed. Store limits that follow the owner's plan are a later decision.

## Where the check happens

- Worker only. The browser can hide buttons, but the Worker decides.
- Each AI route reads the signed-in user's `plan` and returns a clear error (for example 402 or 403 with a message) when the plan is not enough.
- Role checks (`authorize()`) and plan checks stay as separate steps in the Worker.

## How a plan gets set

Open question. Options:

1. Manual: the platform admin sets the plan in Store Management. Simplest, good for a trial.
2. Payment provider webhook (for example Stripe) updates the plan. Needs a webhook route, signature check, and a way to map the customer to the user.

Recommendation: start with manual, then add the webhook when billing is ready.

Stripe is ready (account exists). Options are not decided yet. If Stripe is used, these pieces are needed:

- Stripe products and prices, created in test mode first.
- A checkout method (Stripe Checkout or a Payment Link) that sends the Recipe Builder user ID with the payment.
- A webhook route in the Worker that verifies Stripe's signature before changing a plan. Add the route to `wrangler.toml`.
- Secrets (Stripe secret key and webhook signing secret) set with `wrangler secret put`, never in `wrangler.toml`.
- A public path for the webhook. Cloudflare Access must not block it. The rest of the Recipe Builder API stays behind Access.
- The Stripe customer ID saved on the user record, so later events map to the right user.
- Webhook events to handle: subscription started, changed, or ended, and payment failed.

Stripe handles card storage, invoices, and receipts. The Worker only stores plan state and checks it on AI routes.

## Rollout

1. Add the `plan` field with `free` as the default. No visible change.
2. Add plan checks to AI routes, after testing.
3. Add a plan field to Store Management so the platform admin can set it.
4. Add billing later, if needed.

## Open questions

- Plan names, price, and whether there is more than one paid level.
- Does the Editor role get AI access from the owner's plan, or from the editor's own plan?
- Are AI limits counted per user per month, or is it on/off only?
- Should a lapsed subscription turn AI off right away or at the end of the period?
