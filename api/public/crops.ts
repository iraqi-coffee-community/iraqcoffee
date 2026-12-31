import {
  PUBLIC_API_CACHE_CONTROL,
  runPublicFirestoreQuery,
  serializePublicCrop,
  type PublicApiRequest,
  type PublicApiResponse,
} from '../_lib/firestoreRest.js';

export function createPublicCropsHandler(
  queryFn: typeof runPublicFirestoreQuery = runPublicFirestoreQuery
) {
  return async function handler(req: PublicApiRequest, res: PublicApiResponse) {
    if (req.method && req.method !== 'GET') {
      res.status(405).json({ ok: false, error: 'Method Not Allowed' });
      return;
    }

    try {
      const docs = await queryFn('crops', {
        field: { fieldPath: 'name' },
        op: 'GREATER_THAN',
        value: { stringValue: '' },
      });

      const items = docs
        .map((d) => serializePublicCrop(d.id, d.data))
        .filter((x): x is Record<string, unknown> => x !== null);

      res.setHeader?.('Cache-Control', PUBLIC_API_CACHE_CONTROL);
      res.status(200).json({ ok: true, items });
    } catch (err) {
      console.error('/api/public/crops failed:', err);
      res.status(502).json({ ok: false, error: 'تعذّر جلب قائمة المحاصيل.' });
    }
  };
}

export default createPublicCropsHandler();
