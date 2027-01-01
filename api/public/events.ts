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
      // Read published events; gracefully try event_rsvps for pre-rules-deploy count compatibility
      // (after event_rsvps privacy rules deploy, falls back cleanly to stored attendeesCount on event doc).
      const [eventDocs, rsvpDocs] = await Promise.all([
        queryFn('events', {
          field: { fieldPath: 'status' },
          op: 'EQUAL',
          value: { stringValue: 'published' },
        }),
        queryFn('event_rsvps', {
          field: { fieldPath: 'userUid' },
          op: 'GREATER_THAN',
          value: { stringValue: '' },
        }).catch(() => null),
      ]);

      const rsvpCountByEvent = new Map<string, number>();
      if (rsvpDocs) {
        for (const r of rsvpDocs) {
          const eventId = typeof r.data.eventId === 'string' ? r.data.eventId : '';
          if (!eventId) continue;
          rsvpCountByEvent.set(eventId, (rsvpCountByEvent.get(eventId) || 0) + 1);
        }
      }

      const items = eventDocs
        .map((e) =>
          serializePublicEvent(
            e.id,
            e.data,
            rsvpDocs ? rsvpCountByEvent.get(e.id) || 0 : undefined
          )
        )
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
