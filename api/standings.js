import { getAllSystemStandings } from '../server/standings.js';

export default async function handler(req, res) {
  try {
    const data = await getAllSystemStandings();
    res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=300');
    res.status(200).json(data);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Standings error' });
  }
}
