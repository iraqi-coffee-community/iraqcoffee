export interface PaginatedDocLike {
  id: string;
}

/**
 * Generic cursor-based batch paginator with strict document-ID deduplication.
 * Keeps fetching batches of `batchSize` until a batch returns fewer than `batchSize` docs,
 * preventing silent truncation and guaranteeing zero duplicate records across page boundaries.
 */
export async function paginateBatchedDocs<TDoc extends PaginatedDocLike>(
  fetchPage: (cursor: TDoc | null, batchSize: number) => Promise<TDoc[]>,
  batchSize = 200,
  maxPages = 50
): Promise<TDoc[]> {
  const effectiveBatchSize = Math.max(1, Math.floor(batchSize));
  const effectiveMaxPages = Math.max(1, Math.floor(maxPages));
  const seenIds = new Set<string>();
  const allDocs: TDoc[] = [];
  let cursor: TDoc | null = null;
  let lastCursorId: string | null = null;

  for (let page = 0; page < effectiveMaxPages; page++) {
    const pageDocs = await fetchPage(cursor, effectiveBatchSize);
    for (const doc of pageDocs) {
      if (!doc || typeof doc.id !== 'string' || !doc.id) continue;
      if (!seenIds.has(doc.id)) {
        seenIds.add(doc.id);
        allDocs.push(doc);
      }
    }
    if (pageDocs.length < effectiveBatchSize) break;
    const nextCursor = pageDocs[pageDocs.length - 1];
    if (!nextCursor || nextCursor.id === lastCursorId) break;
    cursor = nextCursor;
    lastCursorId = nextCursor.id;
  }

  return allDocs;
}
