import {
  PUBLIC_API_CACHE_CONTROL,
  runPublicFirestoreQuery,
  serializePublicContest,
  serializePublicContestEntry,
  type PublicApiRequest,
  type PublicApiResponse,
} from '../_lib/firestoreRest.js';

export function createPublicContestsHandler(
  queryFn: typeof runPublicFirestoreQuery = runPublicFirestoreQuery
) {
  return async function handler(req: PublicApiRequest, res: PublicApiResponse) {
    if (req.method && req.method !== 'GET') {
      res.status(405).json({ ok: false, error: 'Method Not Allowed' });
      return;
    }

    try {
      // Read published contests & entries; gracefully try contest_votes for pre-rules-deploy count compatibility
      // (after contest_votes privacy rules deploy, falls back cleanly to stored votesCount on entry doc).
      const [contestDocs, entryDocs, voteDocs] = await Promise.all([
        queryFn('contests', {
          field: { fieldPath: 'status' },
          op: 'EQUAL',
          value: { stringValue: 'published' },
        }),
        queryFn('contest_entries', {
          field: { fieldPath: 'title' },
          op: 'GREATER_THAN',
          value: { stringValue: '' },
        }),
        queryFn('contest_votes', {
          field: { fieldPath: 'voterUid' },
          op: 'GREATER_THAN',
          value: { stringValue: '' },
        }).catch(() => null),
      ]);

      const voteCountByEntry = new Map<string, number>();
      if (voteDocs) {
        for (const v of voteDocs) {
          const entryId = typeof v.data.entryId === 'string' ? v.data.entryId : '';
          if (!entryId) continue;
          voteCountByEntry.set(entryId, (voteCountByEntry.get(entryId) || 0) + 1);
        }
      }

      const entriesByContest = new Map<string, Array<Record<string, unknown>>>();
      for (const e of entryDocs) {
        const clean = serializePublicContestEntry(
          e.id,
          e.data,
          voteDocs ? voteCountByEntry.get(e.id) || 0 : undefined
        );
        if (!clean) continue;
        const contestId = String(clean.contestId);
        const { contestId: _omit, ...entryWithoutContestId } = clean;
        const list = entriesByContest.get(contestId) || [];
        list.push(entryWithoutContestId);
        entriesByContest.set(contestId, list);
      }

      const items = contestDocs
        .map((c) => serializePublicContest(c.id, c.data, entriesByContest.get(c.id) || []))
        .filter((x): x is Record<string, unknown> => x !== null);

      res.setHeader?.('Cache-Control', PUBLIC_API_CACHE_CONTROL);
      res.status(200).json({ ok: true, items });
    } catch (err) {
      console.error('/api/public/contests failed:', err);
      res.status(502).json({ ok: false, error: 'تعذّر جلب المسابقات.' });
    }
  };
}

export default createPublicContestsHandler();
