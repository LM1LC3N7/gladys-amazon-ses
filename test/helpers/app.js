// -----------------------------------------------------------------------------
// The app against the SDK's fake Gladys, a scripted Amazon SES (no network) and
// the virtual clock: nothing fires by itself, `clock.advance(ms)` moves the
// time and runs the timers due on the way.
// -----------------------------------------------------------------------------

import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SesApp } from '../../src/app.js';
import { SesError } from '../../src/ses.js';
import { createMemoryStore } from '../../src/store.js';
import { settle, testClock } from './clock.js';

export const SELECTOR = 'amazon-ses';
// Made-up credentials, built at run time: never real ones, never the format
// GitHub's push protection looks for in the source.
export const KEY_ID = ['AKIA', 'TESTONLY', '00000001'].join('');
export const KEY_ID_2 = ['AKIA', 'TESTONLY', '00000002'].join('');
export const SECRET = ['test', 'secret', 'one'].join('/').padEnd(40, 'Q');
export const SECRET_2 = ['test', 'secret', 'two'].join('/').padEnd(40, 'R');
export const SENDER = 'home@example.com';
export const TO = 'alice.martin@example.org';
export const TO_2 = 'bob.durand@example.net';
export const CONFIG = {
  access_key_id: KEY_ID,
  secret_access_key: SECRET,
  sender_email: SENDER,
  recipients: `${TO}, ${TO_2}`,
};
export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
// 2026-11-14 10:00 UTC.
export const START = Date.UTC(2026, 10, 14, 10, 0, 0);

export function memoryLogger() {
  const lines = [];
  const log = (level) => (msg) => lines.push(`${level} ${msg}`);
  return { lines, info: log('info'), warn: log('warn'), error: log('error'), debug: log('debug') };
}

let ids = 0;
/** A 200 of SendEmail (its MessageId). */
export const success = () => ({ messageId: `msg-${(ids += 1)}`, status: 200 });

/**
 * A scripted Amazon SES: `answer(call)` -> `{ messageId, status }` or a promise
 * of it, or throws (a SesError). `calls` records every request.
 */
export function fakeSes(answer = success) {
  const ses = {
    answer,
    calls: [],
    async send(request) {
      ses.calls.push(request);
      return ses.answer(request);
    },
  };
  return ses;
}

/** A promise that never settles unless the signal aborts it. */
export function hangUntilAbort(call) {
  return new Promise((_, reject) => {
    call.signal.addEventListener('abort', () => reject(new SesError('timeout', { sent: 'maybe' })));
  });
}

/** A request that waits for `release()` (or the abort). */
export function gate() {
  const waiting = [];
  return {
    waiting,
    answer: (call) =>
      new Promise((resolve, reject) => {
        waiting.push({ call, resolve, reject });
        call.signal.addEventListener('abort', () =>
          reject(new SesError('timeout', { sent: 'maybe' })),
        );
      }),
    release(result = success()) {
      waiting.shift()?.resolve(result);
    },
    fail(err) {
      waiting.shift()?.reject(err);
    },
  };
}

export async function makeApp({
  config = CONFIG,
  store = createMemoryStore(),
  ses = fakeSes(),
  clock = testClock({ start: START }),
  gladys = createFakeGladys({ selector: SELECTOR, config }),
  connect = true,
  spacingMs = 0, // the sending rate is tested on its own
} = {}) {
  const logger = memoryLogger();
  const app = new SesApp({
    gladys,
    store,
    ses,
    logger,
    now: clock.monotonic,
    wallNow: clock.now,
    timers: clock.timers,
    spacingMs,
  });
  if (connect) {
    await app.start();
    await settle();
  }
  return { app, gladys, store, ses, clock, logger };
}

/** The last connection status: [connected, english message]. */
export function lastStatus(gladys) {
  const s = gladys.fake.connectionStatus;
  return s ? [s.connected, s.message?.en ?? ''] : undefined;
}

/** Runs the scene action (to the first recipient unless `to` is given). */
export const sceneSend = (gladys, fields) =>
  gladys.fake.sceneAction('send_email', { to: TO, text: 'The garage door is open', ...fields });

export { settle };
