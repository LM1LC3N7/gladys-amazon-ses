# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [0.1.2] - 2026-12-08

### Changed

- Trademark notice for Amazon SES and AWS (no logo on the cover)

## [0.1.1] - 2026-12-03

### Added

- The “Send an e-mail with Amazon SES” scene action: a plain-text e-mail to the
  recipients fixed in the configuration (all in blind copy, or the one named),
  with the SES message id as output.
- The Test button: one e-mail to the SES mailbox simulator (nothing delivered,
  counted in the daily limit).
- A daily limit (one e-mail per recipient, sliding 24 hours) kept in `/data`
  (2 e-mails per 24 hours at most while `/data` is unread, unreadable, slow or
  not writable); only the refusals SES documents give an e-mail back; never an
  e-mail sent twice; one request at a time, 1 s per recipient between two; a
  pause after a throttling, a 5xx, a denial, a paused account, the SES quota or
  a clock off; a key refused by SES never sent again by itself.
- Addresses with a non-ASCII local part refused (SES has no SMTPUTF8).
- Every SES region; requests signed with SigV4 (no AWS SDK).

[Unreleased]: https://github.com/LM1LC3N7/gladys-amazon-ses/compare/v0.1.2...HEAD
[0.1.2]: https://github.com/LM1LC3N7/gladys-amazon-ses/compare/v0.1.1...v0.1.2
[0.1.1]: https://github.com/LM1LC3N7/gladys-amazon-ses/releases/tag/v0.1.1
