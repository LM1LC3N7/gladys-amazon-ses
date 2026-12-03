// -----------------------------------------------------------------------------
// Entry point: SDK wiring only. SesApp (src/app.js) registers its handlers
// BEFORE connect(); /data holds the daily count, the pause and the refused
// key (src/store.js); Amazon SES is reached through src/ses.js (SigV4 in src/sigv4.js).
//
// Environment variables provided by the Gladys supervisor, read by the SDK:
// GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN, GLADYS_INTEGRATION_SELECTOR.
// -----------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { SesApp } from './src/app.js';
import { createSes } from './src/ses.js';
import { FileStore } from './src/store.js';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const gladys = new GladysIntegration();
const app = new SesApp({
  gladys,
  logger,
  store: new FileStore(),
  ses: createSes({
    userAgent: `gladys-amazon-ses/${version} (+https://github.com/LM1LC3N7/gladys-amazon-ses)`,
  }),
});

gladys.handleShutdown(() => app.stop());

logger.info('Starting the Amazon SES integration...');
app.start().catch((err) => {
  logger.error(`Initial connection failed (${err?.name ?? 'Error'})`);
  process.exit(1);
});
