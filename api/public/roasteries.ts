import {
  PUBLIC_API_CACHE_CONTROL,
  runPublicFirestoreQuery,
  serializePublicRoastery,
  type PublicApiRequest,
  type PublicApiResponse,
} from '../_lib/firestoreRest.js';

export function createPublicRoasteriesHandler(
  queryFn: typeof runPublicFirestoreQuery = runPublicFirestoreQuery
) {
  return async function handler(req: PublicApiRequest, res: PublicApiResponse) {
    if (req.method && req.method !== 'GET') {
      res.status(405).json({ ok: false, error: 'Method Not Allowed' });
      return;
    }

    try {
      const docs = await queryFn('roasteries', {
        field: { fieldPath: 'status' },
        op: 'EQUAL',
        value: { stringValue: 'approved' },
      });

      const items = docs
        .map((d) => serializePublicRoastery(d.id, d.data))
        .filter((x): x is Record<string, unknown> => x !== null);

      res.setHeader?.('Cache-Control', PUBLIC_API_CACHE_CONTROL);
      res.status(200).json({ ok: true, items });
    } catch (err) {
      console.error('/api/public/roasteries failed:', err);
      res.status(502).json({ ok: false, error: 'تعذّر جلب قائمة المحامص.' });
    }
  };
}

export default createPublicRoasteriesHandler();
