# TODO

## Before announcing

- [ ] Test on a real Gladys 5.1+ with a real AWS account: the Test button
      (mailbox simulator), the "Send an e-mail with Amazon SES" scene action
      to one and to all recipients (Bcc) and its `message_id` output, a
      sender not verified, a recipient not verified in the sandbox, a wrong
      key ID, a wrong secret, a key without `ses:SendEmail`, another region.
- [ ] Turn on "Private vulnerability reporting" (SECURITY.md points there).
- [ ] Add the `gladys-assistant-integration` topic to publish in the store
      (after the first release: the store validator needs the GHCR image).
- [ ] Store fields left out of the manifest on purpose (Louis' rule):
      keywords `Amazon SES`, `AWS`, `e-mail`, `email`, `notification`,
      `courriel`; no `countries` (SES sends worldwide).

## To confirm on a real account (built without one)

- [ ] The error type arrives in `x-amzn-ErrorType` (else `__type`/`code` of
      the body) for SendEmail v2, with the documented statuses: a wrong key ID
      = 403 `UnrecognizedClientException`, a wrong secret = 403
      `InvalidSignatureException` (or `SignatureDoesNotMatch`), a missing
      permission = 403 `AccessDeniedException`, a recipient not verified in
      the sandbox = 400 `MessageRejected`.
- [ ] A clock off by more than 5 minutes: 403 `InvalidSignatureException`
      "Signature expired" (or 400 `RequestExpired`) with a `Date` header (the
      skew is learned from it).
- [ ] An e-mail with only `BccAddresses` (several recipients) is accepted and
      delivered (the SES `Destination` makes every list optional).
- [ ] The sender name as RFC 2047 encoded words (`=?UTF-8?B?...?= <addr>`) is
      accepted in `FromEmailAddress`.
- [ ] The rate-exceeded answer of SendEmail v2 (429 `TooManyRequestsException`
      or 400 `ThrottlingException`); both count the e-mail and pause.

## Later

- An HTML part, attachments (a camera image), templates, a configuration set.
- Temporary credentials (session token) or an instance role, if asked.

## Decisions

- 2026-12-08 — Logo: forbidden; https://aws.amazon.com/trademark-guidelines/ allows plain-text fair use only and licenses the AWS logos to customers, partners and licensees (written permission otherwise); trademark notice kept
- **Mutant "Test not counted in the limit" retired** (was #43 of
  `scripts/mutants.json`; later indexes moved up by one): it only changed the
  first gate in `deliver`, which `recheck` repeats before the send, so no test
  can tell it from the original (an equivalent mutant). Both gates stay.
- **0.1.0 set by hand** in package.json, package-lock.json and the manifest
  (`docker_image` `ghcr.io/lm1lc3n7/gladys-amazon-ses:0.1.0`); the Release
  workflow takes over afterwards. The tests never pin the version; the
  User-Agent reads package.json.
- **Built on gladys-sendgrid** (same guards, same /data format with another
  file name): type `provider`, scene action only, `gladys_version: ">=5.1.0"`,
  no `countries`, no `keywords`.
- **No AWS SDK**: SigV4 written from the AWS documentation (`src/sigv4.js`),
  checked on the `get-vanilla` case of the AWS test suite; only the headers
  `content-type`, `host`, `x-amz-date` are signed; the request goes to
  `https://email.<region>.amazonaws.com/v2/email/outbound-emails`, redirects
  not followed, answers read within 64 KB, request bounded by 20 s. The 34
  regions of the SES endpoint page (2026-12-03), default `eu-west-3`.
- **Credentials**: `access_key_id` (string, `AKIA` + capitals/digits; `ASIA`
  temporary keys refused with their own reason) and `secret_access_key`
  (secret, base64 characters, 16 to 128). Neither alone is accepted. The
  credentials for the refusal prints are region + key ID + secret.
- **Classification by documented error type and status** (`src/ses.js`):
  only these give the e-mail back (nothing sent). A throttling (429 or
  `ThrottlingException`), a 5xx, a redirect, a 4xx without an AWS type or with
  a type undocumented at that status, `RequestTimeoutException`,
  `RequestAbortedException`: counted, "may have been sent", never sent again
  (lesson of lot 27 wave 2).
- **Refusal of the key**: 403 `UnrecognizedClientException`,
  `InvalidClientTokenId`, `InvalidSignatureException`, `SignatureDoesNotMatch`
  (two 8-bit prints, labels `a`/`b`, under a random salt in /data; the exact
  value in memory; a new key always tried). "Signature expired" / "not yet
  current" / `RequestExpired` = `clock`: a pause, not a refusal; the client
  then dates its signatures with the `Date` of SES's answers (skew used when
  above 1 minute, ignored above 7 days).
- **Pauses** (60 s doubled up to 1 h, `Retry-After` up to 6 h, in /data):
  throttling, 5xx, `denied` (AccessDenied, NotAuthorized, OptInRequired,
  ExpiredToken, IncompleteSignature), `suspended` (SendingPaused,
  AccountSuspended), `quota` (LimitExceeded), `clock`. Denied, suspended and
  quota are lifted by a change of key, region or sender.
- **Address not verified** (`MessageRejected`,
  `MailFromDomainNotVerifiedException`): not counted (nothing sent, nothing
  billed), shown in the status, no pause (SES refuses it for free).
- **Test button** = one e-mail to `success@simulator.amazonses.com`: works in
  the SES sandbox, outside the SES quota, but billed by AWS, so counted in the
  daily limit (1) and refused beyond it; it lifts a refusal of the key when it
  succeeds. It does not check that the recipients are verified (said in the
  docs).
- **Several recipients = one request with `BccAddresses` only** (nobody sees
  the others, one request instead of N); one recipient = `ToAddresses`. Each
  recipient counts one e-mail (SES bills per recipient).
- **One request at a time** (`MAX_IN_FLIGHT = 1`, 10 waiting), and the next
  one starts at least 1 s per recipient of the previous one later (default
  SES rate 1/s), measured on the monotonic clock from the reservation; a wait
  that would leave less than 2 s before the deadline refuses at once
  ("busy"). The tests set the spacing to 0 except the rate tests (virtual
  and real clock).
- **Sender name** sent as RFC 2047 encoded words (UTF-8 base64, 45 bytes per
  word, cut on a character), so any name is safe in `FromEmailAddress`.
- **/data unread, unreadable, slow or not writable = spare budget** of 2
  e-mails per rolling 24 hours (as gladys-sendgrid).
