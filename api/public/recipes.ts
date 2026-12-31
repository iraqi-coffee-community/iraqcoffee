import {
  PUBLIC_API_CACHE_CONTROL,
  runPublicFirestoreQuery,
  serializePublicRecipe,
  type PublicApiRequest,
  type PublicApiResponse,
} from '../_lib/firestoreRest.js';

export function createPublicRecipesHandler(
  queryFn: typeof runPublicFirestoreQuery = runPublicFirestoreQuery
) {
  return async function handler(req: PublicApiRequest, res: PublicApiResponse) {
    if (req.method && req.method !== 'GET') {
      res.status(405).json({ ok: false, error: 'Method Not Allowed' });
      return;
    }

    try {
      const docs = await queryFn('recipes', {
        field: { fieldPath: 'doseGrams' },
        op: 'GREATER_THAN',
        value: { integerValue: '0' },
      });

      const items = docs
        .map((d) => serializePublicRecipe(d.id, d.data))
        .filter((x): x is Record<string, unknown> => x !== null);

      res.setHeader?.('Cache-Control', PUBLIC_API_CACHE_CONTROL);
      res.status(200).json({ ok: true, items });
    } catch (err) {
      console.error('/api/public/recipes failed:', err);
      res.status(502).json({ ok: false, error: 'تعذّر جلب قائمة الوصفات.' });
    }
  };
}

export default createPublicRecipesHandler();
