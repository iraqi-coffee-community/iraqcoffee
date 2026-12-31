import {
  PUBLIC_API_CACHE_CONTROL,
  runPublicFirestoreQuery,
  serializePublicGrinder,
  type PublicApiRequest,
  type PublicApiResponse,
} from '../_lib/firestoreRest.js';

export function createPublicGrindersHandler(
  queryFn: typeof runPublicFirestoreQuery = runPublicFirestoreQuery
) {
  return async function handler(req: PublicApiRequest, res: PublicApiResponse) {
    if (req.method && req.method !== 'GET') {
      res.status(405).json({ ok: false, error: 'Method Not Allowed' });
      return;
    }

    try {
      const docs = await queryFn('grinders', {
        field: { fieldPath: 'type' },
        op: 'IN',
        value: {
          arrayValue: {
            values: [
              { stringValue: 'يدوية' },
              { stringValue: 'كهربائية' },
              { stringValue: 'تجارية' },
            ],
          },
        },
      });

      const items = docs
        .map((d) => serializePublicGrinder(d.id, d.data))
        .filter((x): x is Record<string, unknown> => x !== null);

      res.setHeader?.('Cache-Control', PUBLIC_API_CACHE_CONTROL);
      res.status(200).json({ ok: true, items });
    } catch (err) {
      console.error('/api/public/grinders failed:', err);
      res.status(502).json({ ok: false, error: 'تعذّر جلب قائمة الطواحين.' });
    }
  };
}

export default createPublicGrindersHandler();
