// -----------------------------------------------------------------------------
// Fixed values: the Amazon SES API v2 endpoints and the limits the integration
// holds itself to (sizes, delays, the daily limit range, the recipients).
// -----------------------------------------------------------------------------

/**
 * The regions where the Amazon SES API v2 is offered, as listed on
 * https://docs.aws.amazon.com/general/latest/gr/ses.html (read on 2026-12-03).
 * The endpoint of a region is `https://email.<region>.amazonaws.com`.
 */
export const REGIONS = [
  'us-east-1',
  'us-east-2',
  'us-west-1',
  'us-west-2',
  'af-south-1',
  'ap-east-2',
  'ap-northeast-1',
  'ap-northeast-2',
  'ap-northeast-3',
  'ap-south-1',
  'ap-south-2',
  'ap-southeast-1',
  'ap-southeast-2',
  'ap-southeast-3',
  'ap-southeast-4',
  'ap-southeast-5',
  'ap-southeast-6',
  'ap-southeast-7',
  'ca-central-1',
  'ca-west-1',
  'eu-central-1',
  'eu-central-2',
  'eu-north-1',
  'eu-south-1',
  'eu-south-2',
  'eu-west-1',
  'eu-west-2',
  'eu-west-3',
  'il-central-1',
  'me-south-1',
  'mx-central-1',
  'sa-east-1',
  'us-gov-east-1',
  'us-gov-west-1',
];
export const DEFAULT_REGION = 'eu-west-3';
export const SERVICE = 'ses';
// SendEmail (https://docs.aws.amazon.com/ses/latest/APIReference-V2/API_SendEmail.html).
export const SEND_PATH = '/v2/email/outbound-emails';
export const hostOf = (region) => `email.${region}.amazonaws.com`;

// The mailbox simulator address that accepts and drops the message (works in
// the SES sandbox; billed like any e-mail, outside the SES sending quota).
export const SIMULATOR = 'success@simulator.amazonses.com';

export const ACTIONS = { TEST: 'test_connection' };
export const SCENE_ACTIONS = { SEND: 'send_email' };

// The daily limit of e-mails (one per recipient), a sliding 24 hours.
export const DEFAULT_DAILY_LIMIT = 20;
export const MIN_DAILY_LIMIT = 1;
export const MAX_DAILY_LIMIT = 500;
export const DAY_MS = 24 * 60 * 60 * 1000;

// The recipients fixed in the configuration.
export const MAX_RECIPIENTS = 10;

// Sizes.
export const MAX_TEXT = 10_000; // characters of the body
export const MAX_SUBJECT = 200; // characters of the subject
export const MAX_NAME = 100; // characters of the sender name
export const MAX_EMAIL = 254; // characters of an address (RFC 5321)
export const MAX_SECRET = 128; // characters of a secret access key (40 today)
export const MAX_RESPONSE_BYTES = 64 * 1024;

// Delays.
export const SCENE_DEADLINE_MS = 25_000; // the scene action declares 30 s
export const TEST_DEADLINE_MS = 25_000; // the Test button declares 30 s
export const REQUEST_TIMEOUT_MS = 20_000; // one HTTP request, at most
export const CONFIG_WAIT_MS = 3_000;
export const CONFIG_RETRY_MIN_MS = 5_000;
export const CONFIG_RETRY_MAX_MS = 60_000;
export const STORE_LOAD_BUDGET_MS = 1_000;
export const STORE_RETRY_MS = 10_000;
export const SAVE_BUDGET_MS = 1_000;
// While /data is unread, unreadable, too slow or a save fails, the count cannot
// survive a restart: only this many e-mails (one per recipient) may leave per
// rolling 24 hours, counted in memory; the next one is refused (`data_unsafe`).
export const SPARE_EMAILS = 2;

// The default SES sending rate is 1 e-mail (recipient) per second: a request
// starts at least this long per recipient of the previous one after it.
export const SPACING_PER_RECIPIENT_MS = 1_000;

// Pauses after a throttling (429), a server error (5xx) or a denial (403).
export const PAUSE_MIN_MS = 60_000;
export const PAUSE_MAX_MS = 60 * 60 * 1000;
export const RETRY_AFTER_MAX_MS = 6 * 60 * 60 * 1000;

// One request in flight per account (the sending rate), at most 10 waiting.
export const MAX_IN_FLIGHT = 1;
export const MAX_WAITING = 10;
