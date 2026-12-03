// -----------------------------------------------------------------------------
// The Amazon SES API v2 client: one signed POST to SendEmail, its answer read
// within 64 KB and classified. Never retried here: an e-mail that may have
// left is never sent twice (the caller decides nothing more is sent).
//
// Answers (https://docs.aws.amazon.com/ses/latest/APIReference-V2/API_SendEmail.html
// and .../CommonErrors.html, read on 2026-12-03). The error type comes from the
// `x-amzn-ErrorType` header, else the `__type` / `code` of the JSON body:
//   200  accepted (MessageId)
//   403 UnrecognizedClientException, InvalidSignatureException,
//       SignatureDoesNotMatch       the key id or the secret is refused
//   403 ... "Signature expired" / "not yet current", 400 RequestExpired
//                                   the clock is off: not a refusal of the key
//   403 AccessDeniedException, OptInRequired, ExpiredTokenException,
//       IncompleteSignature; 401 NotAuthorized    the key may not send: pause
//   400 MessageRejected, MailFromDomainNotVerifiedException
//                                   an address is not verified (SES sandbox)
//   400 AccountSuspendedException, SendingPausedException   the account: pause
//   400 LimitExceededException      the SES quota: pause
//   400 BadRequestException, ValidationError, MalformedHttpRequestException;
//   413 RequestEntityTooLargeException; 404 NotFoundException   refused
//   429 TooManyRequestsException, 400 ThrottlingException   slow down: pause
//   5xx                             SES failing: pause
// Only the documented error types above, at their documented status, prove
// that nothing was sent. A throttling, a 5xx, a timeout, any other 4xx or a
// 4xx without an AWS error type (a proxy page, a cut answer) may have let the
// e-mail leave: counted, never sent again. The bodies are read for the
// classification only: their texts are never logged nor shown (they may quote
// an address).
// -----------------------------------------------------------------------------

import { MAX_RESPONSE_BYTES, REGIONS, SEND_PATH, SERVICE, hostOf } from './constants.js';
import { sign } from './sigv4.js';

/** Connection errors that prove nothing reached SES. */
const NOT_SENT = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ENETUNREACH', 'EHOSTUNREACH']);
const TYPE = /^[A-Za-z][A-Za-z0-9.]{0,99}$/;
// More than this between the local clock and the Date of an answer: the
// signatures are signed with the clock of SES (AWS allows 5 minutes).
const SKEW_TOLERANCE_MS = 60_000;
const SKEW_MAX_MS = 7 * 24 * 60 * 60 * 1000;

/** The documented refusals, per status: nothing was sent. */
const DOCUMENTED = {
  400: {
    MessageRejected: 'unverified',
    MailFromDomainNotVerifiedException: 'unverified',
    AccountSuspendedException: 'suspended',
    SendingPausedException: 'suspended',
    LimitExceededException: 'quota',
    BadRequestException: 'invalid',
    ValidationError: 'invalid',
    ValidationException: 'invalid',
    MalformedHttpRequestException: 'invalid',
    RequestExpired: 'clock',
  },
  401: { NotAuthorized: 'denied' },
  403: {
    UnrecognizedClientException: 'refused',
    InvalidClientTokenId: 'refused',
    InvalidSignatureException: 'refused',
    SignatureDoesNotMatch: 'refused',
    AccessDeniedException: 'denied',
    AccessDenied: 'denied',
    OptInRequired: 'denied',
    ExpiredTokenException: 'denied',
    IncompleteSignature: 'denied',
  },
  404: { NotFoundException: 'invalid' },
  413: { RequestEntityTooLargeException: 'invalid' },
};
// Slow down: the e-mail may still have left (counted, never sent again).
const THROTTLES = new Set(['TooManyRequestsException', 'ThrottlingException', 'Throttling']);
const EXPIRED = /signature expired|not yet current|request has expired/i;

export class SesError extends Error {
  /**
   * @param {string} kind refused | denied | unverified | suspended | quota | clock |
   *   invalid | throttled | unavailable | unexpected | timeout | network
   * @param {object} info sent: false (nothing left), true or 'maybe'
   */
  constructor(kind, { status, sent = 'maybe', retryAfterMs, detail = '' } = {}) {
    super(`Amazon SES: ${kind}${status ? ` (HTTP ${status})` : ''}`);
    this.name = 'SesError';
    Object.assign(this, { kind, status, sent, retryAfterMs, detail });
  }
}

/** The wait asked by a Retry-After (seconds, or an HTTP date compared to the Date of the answer). */
export function retryAfterMs(headers) {
  const get = (name) => {
    const v = headers?.get?.(name);
    return typeof v === 'string' ? v.trim() : '';
  };
  const retry = get('retry-after');
  if (/^\d{1,9}$/.test(retry)) return Number(retry) * 1000;
  const at = Date.parse(get('date'));
  // Without a readable Date, the server time is unknown: no deadline from it.
  if (!Number.isFinite(at)) return undefined;
  const until = Date.parse(retry);
  if (Number.isFinite(until)) return Math.max(0, until - at);
  return undefined;
}

/** The body, at most `max` bytes; null beyond (the rest is never read). */
async function readBounded(response, max) {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** The JSON body as an object, or null. */
function jsonOf(text) {
  if (typeof text !== 'string') return null;
  try {
    const data = JSON.parse(text);
    return data && typeof data === 'object' && !Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

/**
 * The AWS error type of an answer: `x-amzn-ErrorType` ("Type:namespace"),
 * else the `__type` ("namespace#Type") or `code` of the JSON body; '' when none.
 */
export function errorTypeOf(headers, text) {
  const clean = (raw) => {
    if (typeof raw !== 'string') return '';
    const name = raw.split(':')[0].split('#').pop().trim();
    return TYPE.test(name) ? name : '';
  };
  const fromHeader = clean(headers?.get?.('x-amzn-errortype'));
  if (fromHeader) return fromHeader;
  const data = jsonOf(text);
  return clean(data?.__type) || clean(data?.code) || clean(data?.Code);
}

/** The message of an AWS error body (read for the classification only, never shown). */
function messageOf(text) {
  const data = jsonOf(text);
  const m = data?.message ?? data?.Message;
  return typeof m === 'string' ? m.slice(0, 2000) : '';
}

/** The MessageId of an accepted e-mail, or ''. */
function messageIdOf(text) {
  const id = jsonOf(text)?.MessageId;
  return typeof id === 'string' && /^[A-Za-z0-9_.@-]{1,200}$/.test(id) ? id : '';
}

/** Classifies an answer (`text` null: too large to read) or throws the matching SesError. */
export function classify(status, text, headers = new Headers()) {
  if (status >= 200 && status < 300) return { messageId: messageIdOf(text), status };
  const type = errorTypeOf(headers, text);
  if (status === 429 || THROTTLES.has(type)) {
    // Not documented as "not processed": the e-mail may have left.
    throw new SesError('throttled', {
      status,
      sent: 'maybe',
      retryAfterMs: retryAfterMs(headers),
    });
  }
  if (status >= 500) {
    throw new SesError('unavailable', {
      status,
      sent: 'maybe',
      retryAfterMs: retryAfterMs(headers),
    });
  }
  const kind = DOCUMENTED[status]?.[type];
  if (kind) {
    // A signature refused because of the time is about the clock, not the key.
    if ((kind === 'refused' || kind === 'denied') && EXPIRED.test(messageOf(text))) {
      throw new SesError('clock', { status, sent: false, detail: type });
    }
    return failWith(kind, status, type);
  }
  // A redirect (never followed: the signature would go with it), a 4xx without
  // an AWS error type, or a type SES does not document for this status: none is
  // a certain refusal, so the e-mail may have left (counted, never sent again).
  throw new SesError('unexpected', { status, sent: 'maybe', detail: type });
}

function failWith(kind, status, type) {
  throw new SesError(kind, { status, sent: false, detail: `HTTP ${status} ${type}` });
}

/**
 * @param {object} options
 * @param {string} options.userAgent
 * @param {(region: string) => string} [options.urlOf] the SendEmail URL of a region
 *   (a local server in the tests; the signature always names the SES host)
 * @param {typeof fetch} [options.fetch]
 * @param {() => number} [options.wallNow] the clock the signatures are dated with
 */
export function createSes({
  userAgent,
  urlOf = (region) => `https://${hostOf(region)}${SEND_PATH}`,
  fetch = globalThis.fetch,
  wallNow = () => Date.now(),
} = {}) {
  // The gap between the clock of SES (the Date of its answers) and ours, used
  // to date the signatures when it exceeds a minute.
  let skew = 0;
  const learnSkew = (headers, sentAt) => {
    const at = Date.parse(headers?.get?.('date') ?? '');
    if (!Number.isFinite(at)) return;
    const gap = at - sentAt;
    if (Math.abs(gap) > SKEW_MAX_MS) return;
    skew = Math.abs(gap) > SKEW_TOLERANCE_MS ? gap : 0;
  };
  return {
    /** The clock correction in use (tests). */
    get skewMs() {
      return skew;
    },
    /**
     * POST SendEmail; resolves `{ messageId, status }`, or throws a SesError.
     * @param {{ keyId: string, secretKey: string, region: string, body: object, signal: AbortSignal }} request
     */
    async send({ keyId, secretKey, region, body, signal }) {
      // Defence in depth: the host is never typed, whatever the caller passes.
      if (!REGIONS.includes(region)) throw new SesError('unexpected', { sent: false });
      const target = urlOf(region);
      if (!target) throw new SesError('unexpected', { sent: false });
      const payload = JSON.stringify(body);
      const sentAt = wallNow();
      let headers;
      try {
        headers = sign(
          {
            method: 'POST',
            host: hostOf(region),
            path: SEND_PATH,
            headers: { 'content-type': 'application/json' },
            body: payload,
          },
          { keyId, secretKey, region, service: SERVICE },
          sentAt + skew,
        );
      } catch {
        throw new SesError('unexpected', { sent: false });
      }
      let response;
      try {
        response = await fetch(target, {
          method: 'POST',
          redirect: 'manual',
          signal,
          headers: { ...headers, Accept: 'application/json', 'User-Agent': userAgent },
          body: payload,
        });
      } catch (err) {
        if (signal?.aborted) throw new SesError('timeout', { sent: 'maybe' });
        const errCode = err?.cause?.code ?? err?.code;
        throw new SesError('network', {
          sent: NOT_SENT.has(errCode) ? false : 'maybe',
          detail: typeof errCode === 'string' && /^[A-Z_]{2,32}$/.test(errCode) ? errCode : '',
        });
      }
      learnSkew(response.headers, sentAt);
      let text;
      try {
        text = await readBounded(response, MAX_RESPONSE_BYTES);
      } catch {
        // Cut while reading: the status line still says what happened.
        text = null;
      }
      return classify(response.status, text, response.headers);
    },
  };
}
