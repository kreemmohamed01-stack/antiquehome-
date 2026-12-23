const { purgeOnWrite } = require("./_cdn.js");
const { sql, edgeCache } = require("./_db.js");
const { getValidSession } = require("./_auth.js");

function slugify(name) {
  return name.toLowerCase().trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

async function readBody(req) {
  let body = req.body;
  if (typeof body === "string") {
    try { body = JSON.parse(body); } catch { body = {}; }
  }
  return body || {};
}

module.exports = purgeOnWrite(async (req, res) => {
  try {
    if (req.method === "GET") {
      const rows = await sql`SELECT * FROM categories ORDER BY sort_order ASC, name ASC`;
      edgeCache(res);
      res.status(200).json(rows);
      return;
    }

    const session = await getValidSession(req);
    if (!session) { res.status(401).json({ error: "Unauthorized" }); return; }

    if (req.method === "POST") {
      const b = await readBody(req);
      const name = (b.name || "").trim();
      if (!name) { res.status(400).json({ error: "Name is required." }); return; }
      const slug = slugify(name);
      const parentId = b.parentId ? Number(b.parentId) : null;
      const maxRow = await sql`SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM categories`;
      await sql`
        INSERT INTO categories (slug, name, name_ar, image_url, sort_order, parent_id)
        VALUES (${slug}, ${name}, ${b.nameAr ? String(b.nameAr).trim() : null}, ${b.imageUrl || null}, ${maxRow[0].next}, ${parentId})
      `;
      res.status(200).json({ ok: true });
      return;
    }

    if (req.method === "PATCH") {
      const id = Number(req.query.id);
      if (!id) { res.status(400).json({ error: "Missing id" }); return; }
      const b = await readBody(req);

      // ?assign=1 replaces which products belong to this category (the
      // admin category form's product picker) instead of editing the
      // category row itself.
      if (req.query.assign) {
        // Only drops removed links and appends new ones, so products that
        // stay keep their drag-and-drop position in this category.
        const productIds = Array.isArray(b.productIds) ? b.productIds.map(Number).filter(Boolean) : [];
        await sql`DELETE FROM product_categories WHERE category_id = ${id} AND NOT (product_id = ANY(${productIds}::int[]))`;
        await sql`
          INSERT INTO product_categories (product_id, category_id, sort_order)
          SELECT pid, ${id}, (SELECT COALESCE(MAX(sort_order), 0) FROM product_categories WHERE category_id = ${id}) + ord
          FROM unnest(${productIds}::int[]) WITH ORDINALITY AS t(pid, ord)
          ON CONFLICT (product_id, category_id) DO NOTHING
        `;
        res.status(200).json({ ok: true });
        return;
      }

      const name = (b.name || "").trim();
      if (!name) { res.status(400).json({ error: "Name is required." }); return; }
      const parentId = b.parentId ? Number(b.parentId) : null;
      // The slug is deliberately left alone on a rename: it's the
      // category's URL (?category=...), so changing it broke every link
      // to it — the side menu, shared links, Google results.
      await sql`
        UPDATE categories SET name = ${name}, name_ar = ${b.nameAr ? String(b.nameAr).trim() : null}, image_url = ${b.imageUrl || null}, parent_id = ${parentId}
        WHERE id = ${id}
      `;
      res.status(200).json({ ok: true });
      return;
    }

    if (req.method === "DELETE") {
      const id = Number(req.query.id);
      if (!id) { res.status(400).json({ error: "Missing id" }); return; }
      await sql`DELETE FROM categories WHERE id = ${id}`;
      res.status(200).json({ ok: true });
      return;
    }

    res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save category (slug may already exist)." });
  }
});
