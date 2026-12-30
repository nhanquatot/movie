// src/public.js
// Sinh /phim.js và /:id.js từ D1 cho frontend (index.html + watch.html)

export async function handlePublic(request, env, path) {
  const js = (body) => new Response(body, {
    headers: {
      'content-type': 'application/javascript; charset=utf-8',
      'cache-control': 'public, max-age=60'
    }
  });

  // ================= /phim.js =================
  // Format mỗi dòng: id|title|cover|badge
  if (path === '/phim.js') {
    const { results } = await env.DB.prepare(
      `SELECT id, title, cover, badge
       FROM movies
       ORDER BY created_at DESC`
    ).all();

    const lines = results.map(m => {
      const id    = String(m.id    ?? '').replace(/\|/g, ' ');
      const title = String(m.title ?? '').replace(/\|/g, ' ');
      const cover = String(m.cover ?? '').replace(/\|/g, ' ');
      const badge = String(m.badge ?? '').replace(/\|/g, ' ');
      return [id, title, cover, badge].join('|');
    }).join('\n');

    // Escape cho single-quoted JS string
    const safe = lines
      .replace(/\\/g, '\\\\')
      .replace(/'/g,  "\\'")
      .replace(/\r?\n/g, '\\n');

    return js(`var MOVIES =\n'${safe}';\n`);
  }

  // ================= /:id.js =================
  const detail = path.match(/^\/([^/]+)\.js$/);
  if (detail) {
    const id = decodeURIComponent(detail[1]);

    const movie = await env.DB.prepare(
      `SELECT * FROM movies WHERE id=?`
    ).bind(id).first();

    if (!movie) {
      return js('// not found\n');
    }

    const { results: eps } = await env.DB.prepare(
      `SELECT episode_name, video_url
       FROM episodes
       WHERE movie_id=?
       ORDER BY sort_order ASC, id ASC`
    ).bind(id).all();

    const episodes = eps.map(e => {
      const name = String(e.episode_name ?? '').replace(/\|/g, ' ');
      const url  = String(e.video_url    ?? '').replace(/\|/g, ' ');
      return `${name}|${url}`;
    });

    const body = [
      `var TITLE       = ${JSON.stringify(movie.title       ?? '')};`,
      `var YEAR        = ${JSON.stringify(String(movie.year ?? ''))};`,
      `var GENRE       = ${JSON.stringify(movie.genre       ?? '')};`,
      `var COUNTRY     = ${JSON.stringify(movie.country     ?? '')};`,
      `var DIRECTOR    = ${JSON.stringify(movie.director    ?? '')};`,
      `var ACTORS      = ${JSON.stringify(movie.actors      ?? '')};`,
      `var DESCRIPTION = ${JSON.stringify(movie.description ?? '')};`,
      `var EPISODES    = ${JSON.stringify(episodes)};`
    ].join('\n');

    return js(body + '\n');
  }

  return new Response('Not found', { status: 404 });
}