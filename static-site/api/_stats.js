// Visitor statistics: the one queue shared by /api/track (which fills it) and the dashboard's
// /api/analytics (which saves what is waiting before it reads, so its figures are current).
const { sql } = require("./_db.js");
const { createQueue } = require("./_track-queue.js");

// Page views and funnel events are saved in batches so visitors don't keep the database awake.
// A batch can be sent twice: the lock makes the second wait, then it skips the rows already there.
const queue = createQueue(async (rows) => {
  const views = rows.filter((r) => !r.event), events = rows.filter((r) => r.event);
  const lock = () => sql`SELECT pg_advisory_xact_lock(724001)`;
  if (views.length) await sql.transaction([lock(), sql`
    INSERT INTO visits (created_at, visitor_id, session_id, path, referrer, user_agent, is_admin, country, city, device)
    SELECT DISTINCT at, vid, sid, path, ref, ua, admin, country, city, device
    FROM jsonb_to_recordset(${JSON.stringify(views)}::jsonb)
      AS t(at timestamptz, vid text, sid text, path text, ref text, ua text, admin boolean, country text, city text, device text)
    WHERE NOT EXISTS (SELECT 1 FROM visits v WHERE v.visitor_id = t.vid AND v.created_at = t.at AND v.path = t.path)`]);
  if (events.length) await sql.transaction([lock(), sql`
    INSERT INTO cart_events (created_at, visitor_id, session_id, event, product_slug)
    SELECT DISTINCT at, vid, sid, event, slug
    FROM jsonb_to_recordset(${JSON.stringify(events)}::jsonb) AS t(at timestamptz, vid text, sid text, event text, slug text)
    WHERE NOT EXISTS (SELECT 1 FROM cart_events c WHERE c.session_id = t.sid AND c.created_at = t.at AND c.event = t.event
      AND c.product_slug IS NOT DISTINCT FROM t.slug)`]);
});

module.exports = { queue };
