# Amazon SES for Gladys Assistant

Unofficial [Gladys Assistant](https://gladysassistant.com) integration, not
affiliated with Amazon Web Services: **e-mails from your scenes** through the
[Amazon SES API v2](https://docs.aws.amazon.com/ses/latest/APIReference-V2/API_SendEmail.html),
with your own AWS account and an IAM key limited to `ses:SendEmail`.

- a “Send an e-mail with Amazon SES” scene action (plain text), only to the
  recipients fixed in the configuration (1 to 10, in blind copy when several),
  from a verified sender fixed there too;
- a Test button that sends one e-mail to the SES mailbox simulator (nothing
  delivered, billed and counted);
- a daily limit (one e-mail per recipient, sliding 24 hours) kept in `/data`
  (2 e-mails per 24 hours at most while `/data` cannot keep the count), never
  an e-mail sent twice, one request at a time (1 s per recipient between two),
  a pause after a throttling, a server error or a denial, a refused key never
  sent again by itself;
- every SES region; SigV4 signature written from the AWS documentation (no
  AWS SDK).

Needs Gladys 5.1.0 or later. Never tested with a real AWS account yet: built
from the official documentation and tested against local fake servers.

Documentation: [English](docs/en.md) · [Français](docs/fr.md).

## Development

```bash
npm install
npm test            # node --test
npm run lint
npm run format:check
npm run mutants     # mutation check of the guards (scripts/mutants.json), with memcap
npm run cover       # regenerates cover.png
```

Rules for contributors and coding assistants: [CLAUDE.md](CLAUDE.md).
Open points and decisions: [TODO.md](TODO.md).

## Credits and license

Apache-2.0 ([LICENSE](LICENSE)). No third-party code besides the Gladys SDK:
see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Amazon SES and AWS and its logo are trademarks of Amazon.com, Inc. or its affiliates. This integration is unofficial and is not affiliated with, endorsed or sponsored by Amazon.com, Inc. or its affiliates.
