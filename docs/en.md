# Amazon SES for Gladys

Unofficial integration, not affiliated with Amazon Web Services. It **sends** e-mails from your scenes through
your Amazon SES account with the SES API v2 (`SendEmail`, requests signed with AWS Signature Version 4); it
never reads any. This integration has never been tested with a real AWS account: it was built from the
official Amazon SES documentation and tested against local fake servers. Reports are welcome.

## What leaves, and when

An e-mail leaves only on one of these two paths:

1. **The “Send an e-mail with Amazon SES” scene action**: one plain-text e-mail, with an optional subject (the
   default subject otherwise), to the **recipients of the configuration**: all of them when the “Recipient”
   field is empty, or the one it names. An address that is not in the list is refused and nothing leaves: a
   scene cannot write to anyone else. One recipient is put in “To”; several are put in blind copy (“Bcc”)
   only, so nobody sees the others' addresses. Its output `message_id` is the SES `MessageId`.
2. **The Test button**: one e-mail from your sender to the SES **mailbox simulator**
   (`success@simulator.amazonses.com`), which SES accepts and drops. It checks the key, its permission and the
   sender. It works in the SES sandbox, but AWS bills it like any e-mail, so it is **counted in the daily
   limit**. In the sandbox, your recipients must be verified too: the Test does not check them, the first
   real e-mail does. If your IAM policy limits the recipients (`ses:Recipients`), allow the simulator address
   or the Test is denied.

Nothing is sent at start-up, on a schedule, on a reconnection or when the configuration is saved. The Gladys
messages (“Send a message” action, system messages) are not relayed: this integration only serves scenes.

## Setting up

1. In the Amazon SES console, **in the region you will use**, verify the sender address (or its domain):
   **Configuration → Identities → Create identity**. While your account is in the **SES sandbox**, verify
   every recipient address too (or request production access).
2. In IAM, create a user for Gladys with only this permission (an inline policy):

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [{ "Effect": "Allow", "Action": "ses:SendEmail", "Resource": "*" }]
   }
   ```

   You may narrow `Resource` to your identity's ARN. Then **Security credentials → Create access key**: copy
   the access key ID (`AKIA…`) and the secret access key (shown once). Temporary keys (`ASIA…`) are refused:
   they need a session token.

3. In Gladys, choose the region, fill in the access key ID, the secret access key, the sender address,
   optionally the sender name, the recipients (1 to 10 addresses separated by commas), the default subject
   and the daily limit; save, then click **Test**.

The secret access key is kept by Gladys in its database, never shown again, and sent only to Amazon SES, as a
signature of each request: the key itself never travels.

## What protects your account and your bill

- **Fixed recipients and sender**: only the administrator chooses them, in the configuration.
- **Daily limit** (20 by default, 1 to 500): at most this many e-mails over any 24 hours, **one per
  recipient** (an e-mail to 3 recipients counts 3, as SES bills it; the Test e-mail counts 1). Beyond it
  nothing is sent (an e-mail that does not fit for all its recipients is refused whole) and the action fails
  with the time of the next possible e-mail. The count is kept in `/data` across restarts. An e-mail is
  counted before it leaves. It is given back only when nothing left: SES answered one of the refusals its
  documentation lists (below), or the connection never opened (connection refused, unknown name, network
  unreachable). No answer, a cut connection, a throttling (429, `ThrottlingException`), a 5xx, a redirect, a
  4xx without an AWS error type (a proxy page) or with a type SES does not document there keep it counted: it
  may have left.
- **/data not safe**: while `/data` is not read yet, unreadable, too slow (more than 1 second) or a write
  fails, the count could not survive a restart. Then only **2 e-mails per rolling 24 hours** leave (counted in
  memory, one per recipient); the next is refused (“/data is unread, unreadable or cannot be written…”) and
  the status says so. A `/data` that does not exist yet (first start) is normal: the daily limit applies.
- **Never sent twice**: SES accepts an e-mail with a `200` and its `MessageId`; the integration never sends an
  e-mail again, whatever happened. When SES did not confirm, the action fails with “it may have been sent, so
  it is not sent again”.
- **Texts bounded**: subject on one line (line breaks removed), 200 characters at most; text 10,000
  characters at most; plain text only, UTF-8.
- **One request at a time**, 10 waiting; beyond, or when the wait would leave too little time, “too many
  e-mails at once” and nothing is sent. Two requests start at least **1 second per recipient** of the first
  apart (the default SES sending rate is 1 e-mail per second). An e-mail waiting while the key, the region or
  the sender changes, or whose recipient is removed from the list, is not sent.
- **Pauses**: after a throttling, a SES server error (5xx), a denial (`AccessDeniedException`,
  `NotAuthorized`, `OptInRequired`...), a paused or suspended account (`SendingPausedException`,
  `AccountSuspendedException`), a reached quota (`LimitExceededException`) or a clock SES finds off, nothing
  is sent for 60 seconds, doubled at each new failure up to 1 hour (a `Retry-After` is followed up to 6
  hours), Test included. The pause is kept in `/data`. Saving another key, region or sender lifts a pause set
  by a denial, a paused account or the quota at once (a throttling, 5xx or clock pause stays).
- **Refused key**: only `UnrecognizedClientException`, `InvalidClientTokenId`, `InvalidSignatureException`
  or `SignatureDoesNotMatch` (HTTP 403) with an AWS error type. Then nothing more is sent with this key until
  the key ID, the secret or the region changes or the Test button succeeds (the Test button tries a refused
  key too, outside a pause). Only two 8-bit prints of a salted HMAC are kept in `/data`, never the key; a new
  key entered while the integration runs is tried even if its prints happen to match (a key entered while it
  was stopped is blocked by such a match, 1 chance in 65,536: the Test button then lifts it). A signature
  refused because of the time (“Signature expired”, `RequestExpired`) is not a refusal of the key: the next
  requests are dated with the clock of SES (read from its answers) after the pause.
- **Address not verified** (`MessageRejected`, `MailFromDomainNotVerifiedException`): nothing was sent and
  nothing is billed; the action fails and the status says to verify the sender or, in the sandbox, the
  recipients. No pause.

## Status

| Status                                                       | Meaning                                                                                 |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| Ready                                                        | Settings filled in; the key is checked at the first e-mail or the Test button.          |
| Amazon SES accepted the last e-mail                          | With the count of the last 24 hours and the limit.                                      |
| Amazon SES accepted the key, the sender and a test e-mail    | The last Test succeeded (the simulator delivers nothing).                               |
| Refused key / denied / not verified / paused / limit reached | Nothing is sent; the text says until when or what to change.                            |
| Daily counter not saved                                      | `/data` is unread, read-only or slow: only 2 e-mails per 24 hours leave until it works. |

## Privacy

The logs show addresses masked (`j***@e***.com`); the key ID, the secret, subjects and texts are never logged,
put in the status or written to `/data`, nor the texts of SES error answers (they may quote an address).
`/data/amazon-ses.json` holds the times of the e-mails of the last 24 hours, the pause and the prints of a
refused key.

## Limits

- Plain text only; no attachment, no template, no HTML, no configuration set.
- E-mails are not received; bounces and complaints are not read.
- The SES quotas of your account (24-hour quota, sending rate) apply on top of the daily limit; every e-mail
  is billed by AWS.
- Long-term IAM user keys only (no temporary credentials, no instance role).

Amazon SES and AWS and its logo are trademarks of Amazon.com, Inc. or its affiliates. This integration is unofficial and is not affiliated with, endorsed or sponsored by Amazon.com, Inc. or its affiliates.
