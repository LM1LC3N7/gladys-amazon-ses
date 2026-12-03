# CLAUDE.md

Project rules for coding assistants (Claude Code reads this file) and for human
contributors.

## What this is

A Gladys Assistant **external integration** of type `provider` (scene action
only, Gladys 5.1.0+): a Node.js service (Node 22+, ESM, no build step) in its
own sandboxed Docker container, talking to Gladys through
[`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js)
and to the **Amazon SES API v2** (`SendEmail`) with plain `fetch`, signed with
AWS Signature Version 4 written by hand (`src/sigv4.js`), with the user's own
IAM access key (`ses:SendEmail` is enough). E-mails leave on two paths only:
the `send_email` scene action, to the recipients fixed in the configuration,
and the `test_connection` button (one e-mail to the SES mailbox simulator,
billed, counted). Unofficial: not affiliated with Amazon Web Services.

## Commands

```bash
npm install
npm test                                  # node --test, the built-in runner
node --test test/app.test.js              # one file
node --test --test-name-pattern "limit"   # tests whose name matches
npm run lint                              # ESLint
npm run format:check                      # Prettier, as the CI runs it
npm run format                            # Prettier, fix in place
npm run mutants                           # mutation check (scripts/mutants.json), use memcap
npx github:GladysAssistant/integration-store .   # store admission checks
```

The CI (`.github/workflows/ci.yml`) runs `format:check`, `lint` and `test` on
Node 22 and 24, and builds the Docker image: run the three commands before
pushing.

## Architecture

```
index.js                          SDK wiring only: SesApp, FileStore, createSes
src/app.js                        SesApp: handlers, configuration, daily limit, queue,
                                  sending rate, pause, refusal, status, Test button
src/ses.js                        the only network access: one signed POST, bounded read,
                                  classification by AWS error type, clock skew
src/sigv4.js                      AWS Signature Version 4 (checked on the AWS test suite)
src/config.js                     the form, checked (never throws, never shows a bad value);
                                  address and recipient checks, masking
src/store.js                      /data/amazon-ses.json (send times of the last 24 h, pause, refusal)
src/constants.js                  endpoints, bounds, delays, manifest keys
src/i18n.js                       runtime texts (en/fr)
gladys-assistant-integration.json manifest: type provider, Test, scene action
docs/en.md, docs/fr.md            user documentation, re-hosted by Gladys (mandatory)
test/                             node --test: fake Gladys, scripted SES, virtual clock;
                                  test/ses.test.js: the client on a local HTTP server
scripts/                          cover.png generator, mutation runner and list
```

## Rules

- **Never sent twice.** No retry, in the client or the app (200 = accepted).
  An e-mail is counted in the daily limit (one per recipient, the Test e-mail
  included) BEFORE it leaves, given back only when SES answered one of the
  refusals it documents (type and status, `src/ses.js`) or the connection
  never opened. A throttling, a 5xx, a 4xx without an AWS error type: counted.
- **Only the configured recipients and sender.** A scene names one of the
  recipients or none (all, in Bcc); anything else is refused before counting.
- **Nothing leaves without a person**: a scene action or the Test button. No
  call at start-up, on a schedule or on a reconnection.
- **Never a key ID, a secret, a full address, a subject, a text or a SES error
  text** in a log, the status, an error, `/data` or a test fixture (the test
  keys are made up and built at run time, never in the AWS key format in the
  source). Addresses go through `maskEmail`.
- **Only a 403 `UnrecognizedClientException` / `InvalidClientTokenId` /
  `InvalidSignatureException` / `SignatureDoesNotMatch` is a refusal of the
  key**, unless its message says the signature expired (the clock). A refused
  key is never sent again by itself; a new key or region is always tried; the
  Test button always tries.
- **Throttling, 5xx, denial, paused account, quota, clock**: a pause on the
  monotonic clock (60 s doubled up to 1 h, Retry-After up to 6 h), its wall end
  in `/data`; the wall clock serves only `/data`, the signatures and the times
  shown.
- **One request at a time**, the next one at least 1 s per recipient later.
- **/data unreadable is not empty**: read again every 10 s, one read at a time,
  never written before it was read; never blocks a send.
- **Config keys, the action key and the scene action key are forever**
  (`region`, `access_key_id`, `secret_access_key`, `sender_email`, `sender_name`, `recipients`,
  `default_subject`, `daily_limit`, `test_connection`, `send_email` and its
  fields `to`, `subject`, `text`, output `message_id`).
- **The container rootfs is read-only.** Write only under `/data`.
- **Versions belong to the Release workflow** (Actions → Release). Never edit
  `version` in `package.json` or in the manifest, nor the `docker_image` tag,
  by hand — except on the hand-pushed tag path, which bumps all three
  together before tagging. `test/manifest.test.js` checks they agree.
- **Changelog.** Every user-visible change adds a line under `## [Unreleased]`
  in `CHANGELOG.md` (`### Added`, `Changed`, `Fixed`, `Removed`, `Security`).
  Never write a version heading: the Release workflow moves the section.
- **Manifest.** Texts are multi-language objects `{ "en": ..., "fr": ... }`.
  The catalog `description` holds 10 to 100 characters per language.
  `test/manifest.test.js` ties the manifest to the code: change both sides
  together.
- **User-facing text** is bilingual (English and French): action messages,
  manifest texts, and `docs/en.md` / `docs/fr.md`, kept in sync.
- **Style.** Prettier formats, ESLint catches mistakes. Comments explain why,
  in English. Tests never touch the network (the client tests talk to a local
  server on 127.0.0.1).
