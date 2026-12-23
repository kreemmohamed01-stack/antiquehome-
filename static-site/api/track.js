const { sql } = require("./_db.js");
const { createQueue } = require("./_track-queue.js");

const BOT_UA = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegrambot|discordbot|pingdom|uptimerobot|lighthouse|headlesschrome|phantomjs|curl|wget|python-requests|axios|go-http-client|vercel-screenshot|ahrefs|semrush|mj12bot|dotbot/i;

// Fire-and-forget funnel events beyond page views: add_to_cart and
// checkout_started. "purchased" isn't logged here — it's read straight
// from the real orders table so it can never drift from actual sales.
const ALLOWED_EVENTS = new Set(["add_to_cart", "checkout_started"]);

// Page views and funnel events are saved in batches so visitors don't keep the
// database awake; recent ones can reach the dashboard up to 30 minutes late.
const queue = createQueue(async (rows) => {
  const views = rows.filter((r) => !r.event), events = rows.filter((r) => r.event);
  if (views.length) await sql`
    INSERT INTO visits (created_at, visitor_id, session_id, path, referrer, user_agent, is_admin, country, city, device)
    SELECT at, vid, sid, path, ref, ua, admin, country, city, device
    FROM jsonb_to_recordset(${JSON.stringify(views)}::jsonb)
      AS t(at timestamptz, vid text, sid text, path text, ref text, ua text, admin boolean, country text, city text, device text)`;
  if (events.length) await sql`
    INSERT INTO cart_events (created_at, visitor_id, session_id, event, product_slug)
    SELECT at, vid, sid, event, slug
    FROM jsonb_to_recordset(${JSON.stringify(events)}::jsonb) AS t(at timestamptz, vid text, sid text, event text, slug text)`;
});

// Shares one serverless function (Vercel's Hobby plan caps functions per
// deployment) between the page-view beacon and the cart/checkout funnel
// events — same fire-and-forget shape, routed by which fields are present.
module.exports = async (req, res) => {
  if (req.method !== "POST") { res.status(405).json({ error: "Method not allowed" }); return; }
  try {
    let body = req.body;
    if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }
    body = body || {};
    const { visitorId, sessionId } = body;
    if (!visitorId || !sessionId) { res.status(400).json({ ok: false }); return; }

    if (body.event) {
      if (!ALLOWED_EVENTS.has(body.event)) { res.status(400).json({ ok: false }); return; }
      await queue.push({
        at: new Date().toISOString(), event: body.event, vid: String(visitorId).slice(0, 64), sid: String(sessionId).slice(0, 64),
        slug: body.productSlug ? String(body.productSlug).slice(0, 200) : null,
      });
      res.status(200).json({ ok: true });
      return;
    }

    const { path, referrer } = body;
    if (typeof path !== "string") { res.status(400).json({ ok: false }); return; }

    const ua = req.headers["user-agent"] || "";
    if (BOT_UA.test(ua) || !ua) { res.status(200).json({ ok: true, skipped: true }); return; }

    const isAdmin = path.startsWith("/admin") || path.startsWith("/dashboard");

    // Vercel resolves these at the edge from the request IP — no IP address
    // itself is ever read or stored, just the country/city it geo-resolved to.
    const country = req.headers["x-vercel-ip-country"] || null;
    const city = req.headers["x-vercel-ip-city"] ? decodeURIComponent(req.headers["x-vercel-ip-city"]) : null;
    const device = /mobile|iphone|android.*mobile|ipod/i.test(ua) ? "mobile" : /ipad|tablet|android(?!.*mobile)/i.test(ua) ? "tablet" : "desktop";

    await queue.push({
      at: new Date().toISOString(), vid: String(visitorId).slice(0, 64), sid: String(sessionId).slice(0, 64), path: path.slice(0, 300),
      ref: referrer ? String(referrer).slice(0, 300) : null, ua: ua.slice(0, 300), admin: isAdmin, country, city, device,
    });
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false });
  }
};
