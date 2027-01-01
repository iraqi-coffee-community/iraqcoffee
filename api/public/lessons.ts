import {
  PUBLIC_API_CACHE_CONTROL,
  runPublicFirestoreQuery,
  serializePublicLesson,
  sortSerializedPublicLessons,
  type PublicApiRequest,
  type PublicApiResponse,
} from '../_lib/firestoreRest.js';

export function createPublicLessonsHandler(
  queryFn: typeof runPublicFirestoreQuery = runPublicFirestoreQuery
) {
  return async function handler(req: PublicApiRequest, res: PublicApiResponse) {
    if (req.method && req.method !== 'GET') {
      res.status(405).json({ ok: false, error: 'Method Not Allowed' });
      return;
    }

    try {
      const docs = await queryFn('lessons', {
        field: { fieldPath: 'status' },
        op: 'EQUAL',
        value: { stringValue: 'published' },
      });

      const items = sortSerializedPublicLessons(
        docs
          .map((d) => serializePublicLesson(d.id, d.data))
          .filter((x): x is Record<string, unknown> => x !== null)
      );

      res.setHeader?.('Cache-Control', PUBLIC_API_CACHE_CONTROL);
      res.status(200).json({ ok: true, items });
    } catch (err) {
      console.error('/api/public/lessons failed:', err);
      res.status(502).json({ ok: false, error: 'تعذّر جلب الدروس.' });
    }
  };
}

export default createPublicLessonsHandler();
