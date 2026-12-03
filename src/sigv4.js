// -----------------------------------------------------------------------------
// AWS Signature Version 4, written from the AWS documentation
// (https://docs.aws.amazon.com/IAM/latest/UserGuide/create-signed-request.html,
// read on 2026-12-03). Only what this integration needs: a request without a
// query string, on a path of plain characters, with a JSON body. The secret
// key only enters the HMAC; it is never returned, logged nor kept.
// -----------------------------------------------------------------------------

import { createHash, createHmac } from 'node:crypto';

const ALGORITHM = 'AWS4-HMAC-SHA256';
const sha256Hex = (data) => createHash('sha256').update(data, 'utf8').digest('hex');
const hmac = (key, data) => createHmac('sha256', key).update(data, 'utf8').digest();

/** `20261203T101500Z` from a time in ms (UTC). */
export function amzDate(ms) {
  return new Date(ms)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

/** One header value as SigV4 wants it: trimmed, inner runs of spaces collapsed. */
const canonicalValue = (value) => String(value).trim().replace(/\s+/g, ' ');

/**
 * The headers to send, `Authorization` and `X-Amz-Date` added.
 * @param {object} request
 * @param {string} request.method
 * @param {string} request.host
 * @param {string} request.path plain characters only (no query, nothing to encode)
 * @param {Record<string, string>} request.headers the other headers to sign
 * @param {string} request.body
 * @param {{ keyId: string, secretKey: string, region: string, service: string }} credentials
 * @param {number} nowMs the signing time (ms, UTC)
 */
export function sign({ method, host, path, headers = {}, body = '' }, credentials, nowMs) {
  if (!/^\/[A-Za-z0-9/_.~-]*$/.test(path)) throw new Error('path not signable');
  const { keyId, secretKey, region, service } = credentials;
  const stamp = amzDate(nowMs);
  const day = stamp.slice(0, 8);
  const all = { ...headers, host, 'x-amz-date': stamp };
  const names = Object.keys(all)
    .map((n) => n.toLowerCase())
    .sort();
  const byName = Object.fromEntries(Object.entries(all).map(([n, v]) => [n.toLowerCase(), v]));
  const canonicalHeaders = names.map((n) => `${n}:${canonicalValue(byName[n])}\n`).join('');
  const signedHeaders = names.join(';');
  const canonicalRequest = [
    method,
    path,
    '', // no query string
    canonicalHeaders,
    signedHeaders,
    sha256Hex(body),
  ].join('\n');
  const scope = `${day}/${region}/${service}/aws4_request`;
  const toSign = [ALGORITHM, stamp, scope, sha256Hex(canonicalRequest)].join('\n');
  const kDate = hmac(`AWS4${secretKey}`, day);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, 'aws4_request');
  const signature = createHmac('sha256', kSigning).update(toSign, 'utf8').digest('hex');
  return {
    ...headers,
    'X-Amz-Date': stamp,
    Authorization: `${ALGORITHM} Credential=${keyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
}
