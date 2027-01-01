import {
  PUBLIC_API_CACHE_CONTROL,
  runPublicFirestoreQuery,
  serializePublicEvent,
  type PublicApiRequest,
  type PublicApiResponse,
} from '../_lib/firestoreRest.js';

export function createPublicEventsHandler(
  queryFn: typeof runPublicFirestoreQuery = runPublicFirestoreQuery
) {
  return async function handler(req: PublicApiRequest, res: PublicApiResponse) {
    if (req.method && req.method !== 'GET') {
      res.status(405).json({ ok: false, error: 'Method Not Allowed' });
      return;
    }

    try {
      // Read published events strictly using stored attendeesCount (event_rsvps is private).
      const eventDocs = await queryFn('events', {
        field: { fieldPath: 'status' },
        op: 'EQUAL',
        value: { stringValue: 'published' },
      });

      const items = eventDocs
        .map((e) => serializePublicEvent(e.id, e.data))
        .filter((x): x is Record<string, unknown> => x !== null);

      res.setHeader?.('Cache-Control', PUBLIC_API_CACHE_CONTROL);
      res.status(200).json({ ok: true, items });
    } catch (err) {
      console.error('/api/public/events failed:', err);
      res.status(502).json({ ok: false, error: 'تعذّر جلب الفعاليات.' });
    }
  };
}

export default createPublicEventsHandler();
