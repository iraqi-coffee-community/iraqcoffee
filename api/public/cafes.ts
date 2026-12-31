import {
  PUBLIC_API_CACHE_CONTROL,
  runPublicFirestoreQuery,
  serializePublicCafe,
  serializePublicCafeOffer,
  serializePublicCafeRating,
  type PublicApiRequest,
  type PublicApiResponse,
} from '../_lib/firestoreRest.js';

export function createPublicCafesHandler(
  queryFn: typeof runPublicFirestoreQuery = runPublicFirestoreQuery
) {
  return async function handler(req: PublicApiRequest, res: PublicApiResponse) {
    if (req.method && req.method !== 'GET') {
      res.status(405).json({ ok: false, error: 'Method Not Allowed' });
      return;
    }

    try {
      const [cafeDocs, ratingDocs, offerDocs] = await Promise.all([
        queryFn('cafes', {
          field: { fieldPath: 'status' },
          op: 'EQUAL',
          value: { stringValue: 'approved' },
        }),
        queryFn('cafe_ratings', {
          field: { fieldPath: 'coffee' },
          op: 'GREATER_THAN_OR_EQUAL',
          value: { integerValue: '1' },
        }),
        queryFn('cafe_offers', {
          field: { fieldPath: 'title' },
          op: 'GREATER_THAN',
          value: { stringValue: '' },
        }),
      ]);

      const ratingsByCafe = new Map<string, Array<Record<string, unknown>>>();
      for (const r of ratingDocs) {
        const clean = serializePublicCafeRating(r.id, r.data);
        if (!clean) continue;
        const cafeId = String(clean.cafeId);
        const list = ratingsByCafe.get(cafeId) || [];
        list.push(clean);
        ratingsByCafe.set(cafeId, list);
      }

      const offersByCafe = new Map<string, Array<Record<string, unknown>>>();
      for (const o of offerDocs) {
        const clean = serializePublicCafeOffer(o.id, o.data);
        if (!clean) continue;
        const cafeId = String(clean.cafeId);
        const { cafeId: _omit, ...offerWithoutCafeId } = clean;
        const list = offersByCafe.get(cafeId) || [];
        list.push(offerWithoutCafeId);
        offersByCafe.set(cafeId, list);
      }

      const items = cafeDocs
        .map((c) =>
          serializePublicCafe(
            c.id,
            c.data,
            ratingsByCafe.get(c.id) || [],
            offersByCafe.get(c.id) || []
          )
        )
        .filter((x): x is Record<string, unknown> => x !== null);

      res.setHeader?.('Cache-Control', PUBLIC_API_CACHE_CONTROL);
      res.status(200).json({ ok: true, items });
    } catch (err) {
      console.error('/api/public/cafes failed:', err);
      res.status(502).json({ ok: false, error: 'تعذّر جلب قائمة الكافيهات.' });
    }
  };
}

export default createPublicCafesHandler();
