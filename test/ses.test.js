// -----------------------------------------------------------------------------
// The Amazon SES client against a real local HTTP server (127.0.0.1): the
// signed request it writes, and how each answer of the SES API v2
// documentation is read. Never the network. SigV4 against the AWS test suite.
// -----------------------------------------------------------------------------

import { createHash, createHmac } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { REGIONS, SEND_PATH, hostOf } from '../src/constants.js';
import { classify, createSes, errorTypeOf, retryAfterMs } from '../src/ses.js';
import { amzDate, sign } from '../src/sigv4.js';

// Made-up credentials, built at run time (never a real key, never the format
// GitHub's push protection looks for in the source).
const KEY_ID = ['AKIA', 'TESTONLY', '00000001'].join('');
const SECRET = ['test', 'secret', 'only'].join('/').padEnd(40, 'Q');
const BODY = {
  FromEmailAddress: 'a@example.com',
  Destination: { ToAddresses: ['b@example.com'] },
  Content: { Simple: { Subject: { Data: 'x' }, Body: { Text: { Data: 'y' } } } },
};
// 2026-11-14 10:00:00 UTC.
const NOW = Date.UTC(2026, 10, 14, 10, 0, 0);

/** A local server: `handler(req, res, body)`; `requests` keeps what came in. */
async function server(t, handler) {
  const requests = [];
  const srv = createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8');
      requests.push({ method: req.method, url: req.url, headers: req.headers, body });
      handler(req, res, body);
    });
  });
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    srv.closeAllConnections();
    return new Promise((resolve) => srv.close(resolve));
  });
  const url = `http://127.0.0.1:${srv.address().port}${SEND_PATH}`;
  return { url, requests, srv };
}

const reply =
  (status, body = '', headers = {}) =>
  (req, res) => {
    res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
    res.end(typeof body === 'string' ? body : JSON.stringify(body));
  };
/** An AWS error the way the SES API v2 writes it (header and body). */
const awsError = (status, type, message = 'm') =>
  reply(status, { message }, { 'x-amzn-ErrorType': `${type}:http://internal.amazon.com/coral/` });

async function send(
  t,
  handler,
  { timeout = 5000, region = 'eu-west-3', wallNow = () => NOW } = {},
) {
  const srv = await server(t, handler);
  const asked = [];
  const client = createSes({
    userAgent: 'gladys-amazon-ses/test',
    urlOf: (r) => (asked.push(r), srv.url),
    wallNow,
  });
  try {
    const result = await client.send({
      keyId: KEY_ID,
      secretKey: SECRET,
      region,
      body: BODY,
      signal: AbortSignal.timeout(timeout),
    });
    return { result, srv, asked, client };
  } catch (error) {
    return { error, srv, asked, client };
  }
}

test('SigV4: the get-vanilla case of the AWS test suite', () => {
  // https://docs.aws.amazon.com/IAM/latest/UserGuide/create-signed-request.html (test suite).
  const secretKey = ['wJalrXUtnFEMI', 'K7MDENG+bPxRfiCYEXAMPLEKEY'].join('/');
  const headers = sign(
    { method: 'GET', host: 'example.amazonaws.com', path: '/', headers: {}, body: '' },
    { keyId: 'AKIDEXAMPLE', secretKey, region: 'us-east-1', service: 'service' },
    Date.UTC(2015, 7, 30, 12, 36, 0),
  );
  assert.equal(headers['X-Amz-Date'], '20150830T123600Z');
  assert.equal(
    headers.Authorization,
    'AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/20150830/us-east-1/service/aws4_request, ' +
      'SignedHeaders=host;x-amz-date, ' +
      'Signature=5fa00fa31553b73ebf1942676e86291e8372ff2a2260956d9b8aae1d763fbf31',
  );
  assert.equal(headers.host, undefined, 'fetch sets the Host itself');
  assert.equal(amzDate(Date.UTC(2026, 0, 2, 3, 4, 5, 678)), '20260102T030405Z');
  assert.throws(() => sign({ method: 'GET', host: 'h', path: '/a b' }, {}, NOW));
});

test('SigV4: a POST with a body and headers given out of order, against the canonical request spelled out', () => {
  const secretKey = ['wJalrXUtnFEMI', 'K7MDENG+bPxRfiCYEXAMPLEKEY'].join('/');
  const body = '{"a":1}';
  const headers = sign(
    {
      method: 'POST',
      host: 'email.eu-west-3.amazonaws.com',
      path: '/v2/email/outbound-emails',
      headers: { 'X-Zeta': '  a   b ', 'content-type': 'application/json' },
      body,
    },
    { keyId: 'AKIDEXAMPLE', secretKey, region: 'eu-west-3', service: 'ses' },
    Date.UTC(2026, 10, 14, 10, 0, 0),
  );
  // Written out by hand from the AWS documentation (sorted lowercase headers,
  // trimmed values, the hash of the body).
  const hex = (d) => createHash('sha256').update(d).digest('hex');
  const canonical = [
    'POST',
    '/v2/email/outbound-emails',
    '',
    'content-type:application/json',
    'host:email.eu-west-3.amazonaws.com',
    'x-amz-date:20261114T100000Z',
    'x-zeta:a b',
    '',
    'content-type;host;x-amz-date;x-zeta',
    hex(body),
  ].join('\n');
  const scope = '20261114/eu-west-3/ses/aws4_request';
  const toSign = ['AWS4-HMAC-SHA256', '20261114T100000Z', scope, hex(canonical)].join('\n');
  let key = `AWS4${secretKey}`;
  for (const part of ['20261114', 'eu-west-3', 'ses', 'aws4_request']) {
    key = createHmac('sha256', key).update(part).digest();
  }
  const signature = createHmac('sha256', key).update(toSign).digest('hex');
  assert.equal(
    headers.Authorization,
    `AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE/${scope}, SignedHeaders=content-type;host;x-amz-date;x-zeta, Signature=${signature}`,
  );
});

test('the endpoints: one https host per listed region', () => {
  assert.equal(new Set(REGIONS).size, REGIONS.length);
  for (const r of REGIONS) {
    assert.match(r, /^[a-z]{2}(-gov)?-[a-z]+-\d$/);
    assert.equal(hostOf(r), `email.${r}.amazonaws.com`);
  }
  assert.equal(SEND_PATH, '/v2/email/outbound-emails');
});

test('the request: signed POST JSON for the SES host and region; 200 with its MessageId', async (t) => {
  const { result, srv, asked } = await send(t, reply(200, { MessageId: '0102018c-abc.d' }), {
    region: 'us-west-2',
  });
  assert.deepEqual(result, { messageId: '0102018c-abc.d', status: 200 });
  assert.deepEqual(asked, ['us-west-2']);
  const [req] = srv.requests;
  assert.equal(req.method, 'POST');
  assert.equal(req.url, SEND_PATH);
  assert.equal(req.headers['content-type'], 'application/json');
  assert.equal(req.headers.accept, 'application/json');
  assert.equal(req.headers['user-agent'], 'gladys-amazon-ses/test');
  assert.equal(req.headers['x-amz-date'], '20261114T100000Z');
  assert.deepEqual(JSON.parse(req.body), BODY);
  // The same signature, computed for the SES host: the secret never travels.
  const expected = sign(
    {
      method: 'POST',
      host: 'email.us-west-2.amazonaws.com',
      path: SEND_PATH,
      headers: { 'content-type': 'application/json' },
      body: req.body,
    },
    { keyId: KEY_ID, secretKey: SECRET, region: 'us-west-2', service: 'ses' },
    NOW,
  );
  assert.equal(req.headers.authorization, expected.Authorization);
  assert.match(
    req.headers.authorization,
    new RegExp(
      `^AWS4-HMAC-SHA256 Credential=${KEY_ID}/20261114/us-west-2/ses/aws4_request, SignedHeaders=content-type;host;x-amz-date, Signature=[0-9a-f]{64}$`,
    ),
  );
  assert.ok(!JSON.stringify(req).includes(SECRET));
});

test('a 200 without a readable MessageId is accepted all the same', async (t) => {
  for (const body of ['', '{"MessageId":"<x>"}', 'z'.repeat(70_000)]) {
    const { result } = await send(t, reply(200, body));
    assert.deepEqual(result, { messageId: '', status: 200 });
  }
});

test('the error type: from x-amzn-ErrorType, else __type or code of the body', () => {
  const h = (o) => new Headers(o);
  assert.equal(
    errorTypeOf(h({ 'x-amzn-errortype': 'MessageRejected:http://x/' }), ''),
    'MessageRejected',
  );
  assert.equal(
    errorTypeOf(h({}), '{"__type":"com.amazon#AccessDeniedException"}'),
    'AccessDeniedException',
  );
  assert.equal(errorTypeOf(h({}), '{"code":"BadRequestException"}'), 'BadRequestException');
  assert.equal(errorTypeOf(h({}), '<html>'), '');
  assert.equal(errorTypeOf(h({ 'x-amzn-errortype': 'a b <c>' }), ''), '');
  assert.equal(errorTypeOf(undefined, null), '');
});

test('403: the key id or the secret refused; a denial; nothing sent; no text kept', async (t) => {
  for (const [type, kind] of [
    ['UnrecognizedClientException', 'refused'],
    ['InvalidSignatureException', 'refused'],
    ['SignatureDoesNotMatch', 'refused'],
    ['InvalidClientTokenId', 'refused'],
    ['AccessDeniedException', 'denied'],
    ['OptInRequired', 'denied'],
    ['IncompleteSignature', 'denied'],
  ]) {
    const { error } = await send(t, awsError(403, type, 'User x@example.com is not authorized'));
    assert.equal(error.kind, kind, type);
    assert.equal(error.sent, false, type);
    assert.equal(error.detail, `HTTP 403 ${type}`);
    assert.doesNotMatch(error.message + error.detail, /x@example|authorized/);
  }
  const notAuthorized = await send(t, awsError(401, 'NotAuthorized'));
  assert.equal(notAuthorized.error.kind, 'denied');
  assert.equal(notAuthorized.error.sent, false);
});

test('a signature refused for its time is the clock, not the key; the clock of SES is then used', async (t) => {
  const date = new Date(NOW + 10 * 60_000).toUTCString(); // SES is 10 minutes ahead
  const { error, client, srv } = await send(t, (req, res) => {
    res.writeHead(403, {
      'Content-Type': 'application/json',
      'x-amzn-ErrorType': 'InvalidSignatureException',
      Date: date,
    });
    res.end(
      JSON.stringify({ message: 'Signature expired: 20261114T100000Z is now earlier than ...' }),
    );
  });
  assert.equal(error.kind, 'clock');
  assert.equal(error.sent, false);
  assert.equal(client.skewMs, 10 * 60_000);
  // The next request (refused again here) is dated with the clock of SES.
  await client
    .send({ keyId: KEY_ID, secretKey: SECRET, region: 'eu-west-3', body: BODY })
    .catch(() => {});
  assert.equal(srv.requests[1].headers['x-amz-date'], '20261114T101000Z');
  const expired = await send(t, awsError(400, 'RequestExpired'));
  assert.equal(expired.error.kind, 'clock');
  // A small gap (under a minute) changes nothing; an absurd one is ignored.
  const small = await send(t, reply(200, {}, { Date: new Date(NOW + 30_000).toUTCString() }));
  assert.equal(small.client.skewMs, 0);
  const absurd = await send(t, reply(200, {}, { Date: 'Sat, 14 Nov 2099 10:00:00 GMT' }));
  assert.equal(absurd.client.skewMs, 0);
});

test('400, 404, 413: the documented refusals; nothing sent', async (t) => {
  for (const [status, type, kind] of [
    [400, 'MessageRejected', 'unverified'],
    [400, 'MailFromDomainNotVerifiedException', 'unverified'],
    [400, 'AccountSuspendedException', 'suspended'],
    [400, 'SendingPausedException', 'suspended'],
    [400, 'LimitExceededException', 'quota'],
    [400, 'BadRequestException', 'invalid'],
    [400, 'ValidationError', 'invalid'],
    [400, 'MalformedHttpRequestException', 'invalid'],
    [404, 'NotFoundException', 'invalid'],
    [413, 'RequestEntityTooLargeException', 'invalid'],
  ]) {
    const { error } = await send(t, awsError(status, type, 'Email address is not verified: x@y.z'));
    assert.equal(error.kind, kind, type);
    assert.equal(error.sent, false, type);
    assert.equal(error.detail, `HTTP ${status} ${type}`);
  }
});

test('a throttling or a 5xx may have left: counted; Retry-After against the Date', async (t) => {
  const a = await send(t, awsError(429, 'TooManyRequestsException'));
  assert.equal(a.error.kind, 'throttled');
  assert.equal(a.error.sent, 'maybe');
  const b = await send(t, awsError(400, 'ThrottlingException'));
  assert.equal(b.error.kind, 'throttled');
  assert.equal(b.error.sent, 'maybe');
  const r = await send(t, reply(429, '', { 'Retry-After': '120' }));
  assert.equal(r.error.retryAfterMs, 120_000);
  const date = 'Sat, 14 Nov 2026 10:00:00 GMT';
  const c = await send(
    t,
    reply(503, '', { 'Retry-After': 'Sat, 14 Nov 2026 10:05:00 GMT', Date: date }),
  );
  assert.equal(c.error.kind, 'unavailable');
  assert.equal(c.error.sent, 'maybe');
  assert.equal(c.error.retryAfterMs, 300_000);
  const h = (o) => new Headers(o);
  assert.equal(retryAfterMs(h({ 'retry-after': 'Sat, 14 Nov 2026 10:05:00 GMT' })), undefined);
  assert.equal(retryAfterMs(h({ 'retry-after': 'soon', date })), undefined);
  assert.equal(retryAfterMs(undefined), undefined);
});

test('a 4xx without an AWS type, or a type at the wrong status, may have left', async (t) => {
  for (const status of [400, 401, 403, 404, 408, 409, 413, 418, 499]) {
    const { error } = await send(t, reply(status, '<html>proxy</html>'));
    assert.equal(error.kind, 'unexpected', String(status));
    assert.equal(error.sent, 'maybe', String(status));
  }
  for (const [status, type] of [
    [403, 'MessageRejected'],
    [400, 'AccessDeniedException'],
    [408, 'RequestTimeoutException'],
    [400, 'RequestAbortedException'],
    [400, 'SomethingNew'],
  ]) {
    const { error } = await send(t, awsError(status, type));
    assert.equal(error.kind, 'unexpected', type);
    assert.equal(error.sent, 'maybe', type);
  }
  // Too large to read: no type, so not a certain refusal.
  const big = await send(
    t,
    reply(403, `{"__type":"UnrecognizedClientException","m":"${'x'.repeat(70_000)}"}`),
  );
  assert.equal(big.error.kind, 'unexpected');
  assert.equal(big.error.sent, 'maybe');
  assert.throws(() => classify(302, ''), { kind: 'unexpected', sent: 'maybe' });
});

test('a redirect is not followed (the signature would go with it)', async (t) => {
  const { error, srv } = await send(
    t,
    reply(302, '', { Location: 'http://127.0.0.1:1/elsewhere' }),
  );
  assert.equal(error.kind, 'unexpected');
  assert.equal(error.status, 302);
  assert.equal(srv.requests.length, 1);
});

test('no answer: a timeout, it may have left; a refused connection: nothing left', async (t) => {
  const { error } = await send(t, () => {}, { timeout: 300 });
  assert.equal(error.kind, 'timeout');
  assert.equal(error.sent, 'maybe');
  const closed = await server(t, () => {});
  const url = closed.url;
  closed.srv.closeAllConnections();
  await new Promise((resolve) => closed.srv.close(resolve));
  const client = createSes({ userAgent: 'x', urlOf: () => url });
  const refused = await client
    .send({
      keyId: KEY_ID,
      secretKey: SECRET,
      region: 'eu-west-3',
      body: BODY,
      signal: AbortSignal.timeout(3000),
    })
    .catch((e) => e);
  assert.equal(refused.kind, 'network');
  assert.equal(refused.sent, false);
  assert.equal(refused.detail, 'ECONNREFUSED');
  const none = await createSes({ userAgent: 'x', urlOf: () => undefined })
    .send({ keyId: KEY_ID, secretKey: SECRET, region: 'mars', body: BODY })
    .catch((e) => e);
  assert.equal(none.kind, 'unexpected');
  assert.equal(none.sent, false);
});

test('a region outside the fixed list is refused before anything is signed or sent', async () => {
  let hits = 0;
  const client = createSes({
    userAgent: 'x',
    urlOf: () => {
      hits += 1;
      return 'http://127.0.0.1:9/';
    },
  });
  for (const region of ['mars', '', undefined, 'eu-west-3.evil.example', '__proto__']) {
    const refused = await client
      .send({ keyId: KEY_ID, secretKey: SECRET, region, body: BODY })
      .catch((e) => e);
    assert.equal(refused.kind, 'unexpected', `${region}`);
    assert.equal(refused.sent, false);
  }
  assert.equal(hits, 0);
});

test('a 429 or 5xx whose body is too large or cut is still a 429 or 5xx', async (t) => {
  const big429 = await send(t, reply(429, 'z'.repeat(70_000), { 'Retry-After': '90' }));
  assert.equal(big429.error.kind, 'throttled');
  assert.equal(big429.error.retryAfterMs, 90_000);
  const cut = await send(t, (req, res) => {
    res.writeHead(503, { 'Content-Type': 'application/json', 'Content-Length': '500' });
    res.write('{"error');
    setTimeout(() => res.destroy(), 20);
  });
  assert.equal(cut.error.kind, 'unavailable');
});

test('a connection reset after the request was written: it may have left', async (t) => {
  const { error, srv } = await send(t, (req) => req.socket.destroy());
  assert.equal(srv.requests.length, 1);
  assert.equal(error.kind, 'network');
  assert.equal(error.sent, 'maybe');
});
