import {
  PUBLIC_API_CACHE_CONTROL,
  runPublicFirestoreQuery,
  serializePublicMarketListing,
  type PublicApiRequest,
  type PublicApiResponse,
} from '../_lib/firestoreRest.js';

export function createPublicMarketHandler(
  queryFn: typeof runPublicFirestoreQuery = runPublicFirestoreQuery
) {
  return async function handler(req: PublicApiRequest, res: PublicApiResponse) {
    if (req.method && req.method !== 'GET') {
      res.status(405).json({ ok: false, error: 'Method Not Allowed' });
      return;
    }

    try {
      const docs = await queryFn('market_listings', {
        field: { fieldPath: 'status' },
        op: 'IN',
        value: {
          arrayValue: {
            values: [{ stringValue: 'approved' }, { stringValue: 'sold' }],
          },
        },
      });

      const items = docs
        .map((d) => serializePublicMarketListing(d.id, d.data))
        .filter((x): x is Record<string, unknown> => x !== null);

      res.setHeader?.('Cache-Control', PUBLIC_API_CACHE_CONTROL);
      res.status(200).json({ ok: true, items });
    } catch (err) {
      console.error('/api/public/market failed:', err);
      res.status(502).json({ ok: false, error: 'تعذّر جلب سوق المستعمل.' });
    }
  };
}

export default createPublicMarketHandler();
