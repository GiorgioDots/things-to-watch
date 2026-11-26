// things to watch: sync API. Everything that isn't /api/* is served from the static files.
const MAX_CHANGES = 500;
const PAGE = 1000;

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
});

const sha256 = s => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));

async function authorized(request, env) {
  const header = request.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const [a, b] = await Promise.all([sha256(token), sha256(env.LIST_SECRET)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

async function sync(request, env) {
  if (!env.LIST_SECRET) return json({ error: 'LIST_SECRET is not set on the server' }, 500);
  if (!(await authorized(request, env))) return json({ error: 'Wrong passphrase' }, 401);

  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad JSON' }, 400); }
  const since = Math.max(0, Number(body.since) || 0);
  const changes = Array.isArray(body.changes) ? body.changes.slice(0, MAX_CHANGES) : [];

  // Write incoming changes. A change only wins if it's newer than what the server has.
  // D1 runs a batch as one transaction, so the counter and the writes stay consistent.
  const stmts = [];
  for (const c of changes) {
    if (typeof c?.id !== 'string' || !c.id || c.id.length > 64) continue;
    const data = JSON.stringify(c.data ?? {});
    if (data.length > 20000) continue;
    stmts.push(env.DB.prepare("UPDATE meta SET v = v + 1 WHERE k = 'seq'"));
    stmts.push(env.DB.prepare(
      `INSERT INTO items (id, data, updated_at, deleted, seq)
       VALUES (?1, ?2, ?3, ?4, (SELECT v FROM meta WHERE k = 'seq'))
       ON CONFLICT (id) DO UPDATE SET
         data = excluded.data, updated_at = excluded.updated_at,
         deleted = excluded.deleted, seq = excluded.seq
       WHERE excluded.updated_at > items.updated_at`
    ).bind(c.id, data, Number(c.updatedAt) || 0, c.deleted ? 1 : 0));
  }
  if (stmts.length) await env.DB.batch(stmts);

  // Send back everything that changed since the phone's last sync.
  const [rows, counter] = await env.DB.batch([
    env.DB.prepare('SELECT id, data, updated_at, deleted, seq FROM items WHERE seq > ?1 ORDER BY seq LIMIT ?2')
      .bind(since, PAGE),
    env.DB.prepare("SELECT v FROM meta WHERE k = 'seq'"),
  ]);
  const list = rows.results;
  const more = list.length === PAGE;
  return json({
    cursor: more ? list[list.length - 1].seq : counter.results[0].v,
    more,
    changes: list.map(r => ({ id: r.id, updatedAt: r.updated_at, deleted: !!r.deleted, data: JSON.parse(r.data) })),
  });
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/sync') {
      if (request.method !== 'POST') return json({ error: 'Use POST' }, 405);
      try { return await sync(request, env); }
      catch (e) { return json({ error: 'Server error' }, 500); }
    }
    if (pathname.startsWith('/api/')) return json({ error: 'Not found' }, 404);
    return env.ASSETS.fetch(request);
  },
};
