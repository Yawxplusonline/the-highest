import { SYSTEM_NAME, SYSTEM_VERSION } from '../shared/constants.js';
import { getProHooksStatus } from '../server/signals.js';
import { getStoreBackendInfo } from '../server/store.js';

export default function handler(req, res) {
  res.status(200).json({
    ok: true,
    system: SYSTEM_NAME,
    version: SYSTEM_VERSION,
    mode: 'VERCEL_SERVERLESS',
    proHooks: getProHooksStatus(),
    store: getStoreBackendInfo(),
    timestamp: new Date().toISOString(),
  });
}
