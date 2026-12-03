import { runLiveSync } from '../../server/realtime.js';

export default async function handler(req, res) {
  try {
    const snapshot = await runLiveSync({ force: true });
    res.status(200).json(snapshot);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Sync error' });
  }
}
