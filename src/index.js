// src/index.js
// Router chính của Worker "movie"

import { handleApi }    from './api.js';
import { handlePublic } from './public.js';

import ADMIN_HTML  from './admin.html';
import ADMIN_CSS   from './admin.css';

const html = (body) => new Response(body, {
  headers: {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-cache'
  }
});

const css = (body) => new Response(body, {
  headers: {
    'content-type': 'text/css; charset=utf-8',
    'cache-control': 'public, max-age=3600'
  }
});

export default {
  async fetch(request, env) {
    const url  = new URL(request.url);
    const path = url.pathname;

    // ----- Admin -----
    if (path === '/' || path === '/admin' || path === '/admin.html') {
      return html(ADMIN_HTML);
    }

    if (path === '/admin.css' || path === '/style.css') {
      return css(ADMIN_CSS);
    }

    // ----- API -----
    if (path.startsWith('/api/')) {
      return handleApi(request, env, path);
    }

    // ----- Frontend scripts: /phim.js, /:id.js -----
    return handlePublic(request, env, path);
  }
};