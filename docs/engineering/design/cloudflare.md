# Cloudflare services

[日本語](cloudflare.ja.md)

## About this document

This design lists the Cloudflare services [weblog.yamanoku.net](../../products/weblog/product.md) already plans to use, and the ones it does not. Writes stay in [owner writing](../../products/weblog/features/owner-writing/requirements.md). Public bytes stay in [public reading](../../products/weblog/features/public-reading/requirements.md). Delivery stays in [ActivityPub](../../products/weblog/features/activitypub/requirements.md). Import stays in [Cosense import](../../products/weblog/features/cosense-import/requirements.md). Moving the host stays in [relocation](../../products/weblog/features/relocation/requirements.md).

### Audience

People and agents provisioning this account.

### Prerequisites

The product rules for Workers Free, the custom domain, and the DNS provider. The requirements linked above.

### Outside this document

- Screen packages and backend package names.
- Path assignment and feed documents.
- Visual design.
- A billed size for the image bucket. Public reading leaves that unmeasured.

## Implementation approach

The app uses the services below. It adds no other Cloudflare product. It does not move itself onto a paid plan.

One Cloudflare Worker on Workers Free serves `weblog.yamanoku.net` and `weblog.yamanoku.app`. Publish with `void deploy --platform cloudflare`. There is no second Worker. The zone stays on the Free plan. The apex `yamanoku.app` is not attached.

One Cron Trigger, `0 * * * *`, runs on that Worker for ActivityPub delivery. Cosense import registers no Cron Trigger. Relocation registers no Cron Trigger.

D1 is the one first store.

Workers KV binding `KEY_CACHE` holds short-lived remote public keys only. It is not the record of followers or jobs.

Queues binding `DELIVERY_QUEUE` carries delivery jobs.

The existing R2 bucket `gyazo-archives` is read and is not copied to another bucket. The owner command for held Scrapbox files writes objects under the prefix `scrapbox-files/`. A public request does not write that bucket. Storage past 10 GB a month stays outside the zero-yen target. The bucket stays in use.

Entry images use the R2 binding `STORAGE`. That binding is not the bucket `gyazo-archives`. Each stored image is one object at the key `notes/{id}`. For a note, that id is the entry id, so an existing object stays at `notes/{entryId}`. An article or a bookmark may store many objects. Storage beyond the free allowance stays outside the zero-yen target. This app does not contract a new paid plan for that binding.

Cloudflare Access on the Zero Trust Free plan covers `/login` on `weblog.yamanoku.app`. Paid Access add-ons stay off. The cookie path attribute stays off, so the session cookie is sent to `/edit` and `/new` on that host and is not sent to the public host.

A custom domain attaches to a zone on the Free plan. The DNS provider can still be replaced. The hostname's HTTPS still resolves to this app.

Workers Web Crypto is a runtime API of this Worker. It is not a second contracted product. The hand-rolled signer uses it.

## Architecture and sequence diagrams

No diagram. The list above is the account. A picture would restate the same names.

## Data model and ER diagrams

None. This design adds no table and no column.

## APIs and interfaces

None added. Each service keeps the binding or path the requirements already name.

## External service integration

The used services are the ones in the implementation approach. Quotas stay in the product and in the requirements linked above. This document adds no quota.

## Data handling

D1 holds the store. KV holds only the short-lived remote key. The queue carries job identifiers. The R2 bucket `gyazo-archives` holds the existing archive. The R2 binding `STORAGE` holds new note-image objects. The actor private key is a Worker secret, not a new product.

## Authentication and authorization notes

Version 1 browser login is Access. Passkey is not the browser login. Removing Access stays an open question in owner writing. Until the owner decides, Access stays.

## Security considerations

The domain does not import the Cloudflare SDK.

## Deployment notes

A push to `main` runs `void deploy --platform cloudflare` in GitHub Actions when the push changes something the published Worker reads. The workflow does not start when every changed path is under `docs/`, a Markdown file in the repository root, `sdev.toml`, `bin/`, `.sdev/`, `.gitignore`, or `.github/`. A push that also changes Worker source or Worker config still deploys. If a push contains more than 1,000 commits, or generating the diff times out, the workflow still runs. If the diff contains more than 3,000 files and the files the filter matches are not in the first 3,000, the workflow does not run. [Workflow syntax](https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax) is the source for those filter limits. The job authenticates with the Actions secret `CLOUDFLARE_API_TOKEN`. The workflow pins `CLOUDFLARE_ACCOUNT_ID` to the account in `void.lock.json`. This document provisions no Cloudflare product. The token still needs Workers Scripts edit, read access to bound resources, and edit access to products that command provisions. [Deploying from CI](https://void.cloud/integrations/cloudflare#deploying-from-ci) is the source for those permissions.

## Alternatives considered

### Workers Paid

The product does not contract Workers Paid at the start, and does not contract it before measurement. The app does not move itself onto a paid plan.

### Workers for Platforms

That product needs its own paid plan. This app deploys directly to the owner's account. It does not install a Void platform.

### Sandboxes and Containers

Sandboxes need Workers Paid and Containers. This app does not use them.

### A service binding to another Worker

An optional binding would call a second Worker. This app does not add it.

### Durable Objects

Workers Free can create one. This app does not. One person's data does not keep an object awake.

### GraphQL Analytics API

Cosense import checks its own tally. It does not call that API.

### Logpush

Delivery does not export logs. Logpush is not used.

### Cloudflare Pages

`wrangler pages deploy` would host a static Pages output. This app's host is the one Worker above. Pages is not that host.

### A Pro or higher zone plan

The custom domain stays on a Free-plan zone. A higher zone plan is not contracted.

### Paid Access add-ons

The Free plan covers the one owner seat. Paid add-ons stay off.

### Cloudflare DNS as a required provider

The DNS provider can be replaced. Cloudflare DNS is not required.

### Passkey as the browser login

Passkey is only a candidate for the time after Access. Version 1 does not adopt it.

## Open questions

The browser login after Access is removed stays open in owner writing. It does not block the list above.
