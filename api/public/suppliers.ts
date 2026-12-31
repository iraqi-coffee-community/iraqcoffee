import {
  PUBLIC_API_CACHE_CONTROL,
  runPublicFirestoreQuery,
  serializePublicSupplier,
  serializePublicSupplierPost,
  type PublicApiRequest,
  type PublicApiResponse,
} from '../_lib/firestoreRest.js';

export function createPublicSuppliersHandler(
  queryFn: typeof runPublicFirestoreQuery = runPublicFirestoreQuery
) {
  return async function handler(req: PublicApiRequest, res: PublicApiResponse) {
    if (req.method && req.method !== 'GET') {
      res.status(405).json({ ok: false, error: 'Method Not Allowed' });
      return;
    }

    try {
      const [supplierDocs, postDocs] = await Promise.all([
        queryFn('suppliers', {
          field: { fieldPath: 'status' },
          op: 'EQUAL',
          value: { stringValue: 'approved' },
        }),
        queryFn('supplier_posts', {
          field: { fieldPath: 'title' },
          op: 'GREATER_THAN',
          value: { stringValue: '' },
        }),
      ]);

      const postsBySupplier = new Map<string, Array<Record<string, unknown>>>();
      for (const p of postDocs) {
        const clean = serializePublicSupplierPost(p.id, p.data);
        if (!clean) continue;
        const supplierId = String(clean.supplierId);
        const { supplierId: _omit, ...postWithoutSupplierId } = clean;
        const list = postsBySupplier.get(supplierId) || [];
        list.push(postWithoutSupplierId);
        postsBySupplier.set(supplierId, list);
      }

      const items = supplierDocs
        .map((s) => serializePublicSupplier(s.id, s.data, postsBySupplier.get(s.id) || []))
        .filter((x): x is Record<string, unknown> => x !== null);

      res.setHeader?.('Cache-Control', PUBLIC_API_CACHE_CONTROL);
      res.status(200).json({ ok: true, items });
    } catch (err) {
      console.error('/api/public/suppliers failed:', err);
      res.status(502).json({ ok: false, error: 'تعذّر جلب قائمة المجهّزين.' });
    }
  };
}

export default createPublicSuppliersHandler();
