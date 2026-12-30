// src/api.js
// Xử lý toàn bộ /api/* — khớp với admin.html

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' }
  });

const err = (msg, status = 400) => json({ error: msg }, status);

async function safeJson(request) {
  try { return await request.json(); } catch { return null; }
}

// Chặn ký tự phá format 'id|title|cover|badge' và 'Tập 1|url'
const BAD_MOVIE_ID = /[\/\\?#%|]/;
const BAD_PIPE     = /\|/;

export async function handleApi(request, env, path) {
  const method = request.method;

  // ================= /api/movies =================
  if (path === '/api/movies') {
    if (method === 'GET') {
      const { results } = await env.DB.prepare(
        `SELECT m.*,
                (SELECT COUNT(*) FROM episodes e WHERE e.movie_id = m.id) AS episode_count
         FROM movies m
         ORDER BY created_at DESC`
      ).all();
      return json({ movies: results });
    }

    if (method === 'POST') {
      const b = await safeJson(request);
      if (!b) return err('Body không hợp lệ');
      if (!b.id || !b.title) return err('id và title bắt buộc');
      if (BAD_MOVIE_ID.test(b.id)) return err('id không được chứa / \\ ? # % |');
      if (BAD_PIPE.test(b.title)) return err('Tiêu đề không được chứa |');

      try {
        await env.DB.prepare(
          `INSERT INTO movies
             (id, title, cover, badge, description, year, genre, country, director, actors)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).bind(
          b.id,
          b.title,
          b.cover       ?? null,
          b.badge       ?? null,
          b.description ?? null,
          b.year        ?? null,
          b.genre       ?? null,
          b.country     ?? null,
          b.director    ?? null,
          b.actors      ?? null
        ).run();
        return json({ ok: true, id: b.id });
      } catch (e) {
        if (String(e).includes('UNIQUE')) return err('id phim đã tồn tại', 409);
        return err('Lỗi DB: ' + e.message, 500);
      }
    }

    return err('Method not allowed', 405);
  }

  // ================= /api/movies/:id =================
  const movieMatch = path.match(/^\/api\/movies\/([^/]+)$/);
  if (movieMatch) {
    const id = decodeURIComponent(movieMatch[1]);

    if (method === 'PUT') {
      const b = await safeJson(request);
      if (!b) return err('Body không hợp lệ');
      if (b.title && BAD_PIPE.test(b.title)) return err('Tiêu đề không được chứa |');

      const r = await env.DB.prepare(
        `UPDATE movies
         SET title=?, cover=?, badge=?, description=?, year=?,
             genre=?, country=?, director=?, actors=?, updated_at=unixepoch()
         WHERE id=?`
      ).bind(
        b.title,
        b.cover       ?? null,
        b.badge       ?? null,
        b.description ?? null,
        b.year        ?? null,
        b.genre       ?? null,
        b.country     ?? null,
        b.director    ?? null,
        b.actors      ?? null,
        id
      ).run();

      if (r.meta.changes === 0) return err('Không tìm thấy phim', 404);
      return json({ ok: true });
    }

    if (method === 'DELETE') {
      // Xoá episodes trước để chắc chắn (D1 không bật FK mặc định)
      await env.DB.batch([
        env.DB.prepare(`DELETE FROM episodes WHERE movie_id=?`).bind(id),
        env.DB.prepare(`DELETE FROM movies   WHERE id=?`).bind(id)
      ]);
      return json({ ok: true });
    }

    return err('Method not allowed', 405);
  }

  // ================= /api/movies/:id/episodes =================
  const epsMatch = path.match(/^\/api\/movies\/([^/]+)\/episodes$/);
  if (epsMatch) {
    const movieId = decodeURIComponent(epsMatch[1]);

    if (method === 'GET') {
      const { results } = await env.DB.prepare(
        `SELECT id, episode_name, video_url, sort_order
         FROM episodes
         WHERE movie_id=?
         ORDER BY sort_order ASC, id ASC`
      ).bind(movieId).all();
      return json({ episodes: results });
    }

    if (method === 'POST') {
      const b = await safeJson(request);
      if (!b) return err('Body không hợp lệ');
      if (!b.episode_name || !b.video_url) return err('Thiếu tên tập hoặc URL');
      if (BAD_PIPE.test(b.episode_name)) return err('Tên tập không được chứa |');
      if (BAD_PIPE.test(b.video_url))    return err('URL video không được chứa |');

      const r = await env.DB.prepare(
        `INSERT INTO episodes (movie_id, episode_name, video_url, sort_order)
         VALUES (?, ?, ?, ?)`
      ).bind(
        movieId,
        b.episode_name,
        b.video_url,
        b.sort_order ?? 0
      ).run();

      return json({ ok: true, id: r.meta.last_row_id });
    }

    return err('Method not allowed', 405);
  }

  // ================= /api/episodes/:id =================
  const epMatch = path.match(/^\/api\/episodes\/(\d+)$/);
  if (epMatch) {
    const id = Number(epMatch[1]);

    if (method === 'PUT') {
      const b = await safeJson(request);
      if (!b) return err('Body không hợp lệ');
      if (BAD_PIPE.test(b.episode_name)) return err('Tên tập không được chứa |');
      if (BAD_PIPE.test(b.video_url))    return err('URL video không được chứa |');

      const r = await env.DB.prepare(
        `UPDATE episodes
         SET episode_name=?, video_url=?, sort_order=?
         WHERE id=?`
      ).bind(
        b.episode_name,
        b.video_url,
        b.sort_order ?? 0,
        id
      ).run();

      if (r.meta.changes === 0) return err('Không tìm thấy tập', 404);
      return json({ ok: true });
    }

    if (method === 'DELETE') {
      const r = await env.DB.prepare(`DELETE FROM episodes WHERE id=?`).bind(id).run();
      if (r.meta.changes === 0) return err('Không tìm thấy tập', 404);
      return json({ ok: true });
    }

    return err('Method not allowed', 405);
  }

  return err('Not found', 404);
}