import { readLedgerAsync, summarizeLedger } from '../server/ledger.js';

export default async function handler(req, res) {
  try {
    const ledger = await readLedgerAsync();
    res.status(200).json(summarizeLedger(ledger));
  } catch (err) {
    res.status(500).json({ error: err.message || 'Ledger error' });
  }
}
