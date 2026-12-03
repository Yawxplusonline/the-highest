import { getLatestSnapshot } from '../../server/realtime.js';

export default async function handler(req, res) {
  try {
    const snapshot = await getLatestSnapshot(25000);
    res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=15');
    res.status(200).json(snapshot);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Snapshot error' });
  }
}
