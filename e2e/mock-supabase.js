// Uçtan uca test için küçük bir sahte Supabase: auth, PostgREST'in kullanılan kısmı, rpc, storage.
// Her kullanıcı yalnızca kendi ofisinin satırlarını görür (RLS benzeri).
const http = require('http');
const crypto = require('crypto');

const db = { users: [], offices: [], members: [], listings: [], clients: [], appts: [], tasks: [], activity: [], uploads: [] };
const tokens = new Map(); // token -> user id
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');

function session(u) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const access_token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: u.id, email: u.email, role: 'authenticated', exp, aud: 'authenticated' })}.sig`;
  tokens.set(access_token, u.id);
  return { access_token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: crypto.randomUUID(), user: pubUser(u) };
}
const pubUser = (u) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, user_metadata: u.meta, app_metadata: {}, created_at: new Date().toISOString() });

function send(res, code, body, extra = {}) {
  res.writeHead(code, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*', ...extra });
  res.end(body === undefined ? '' : JSON.stringify(body));
}

function filters(q) {
  const fs = [];
  for (const [k, v] of q) {
    if (['select', 'order', 'limit', 'on_conflict', 'columns'].includes(k)) continue;
    if (v.startsWith('eq.')) fs.push((r) => String(r[k]) === v.slice(3));
    else if (v.startsWith('in.(')) {
      const set = new Set(v.slice(4, -1).split(',').map((s) => s.replace(/^"|"$/g, '')));
      fs.push((r) => set.has(String(r[k])));
    }
  }
  return (r) => fs.every((f) => f(r));
}

const server = http.createServer((req, res) => {
  let raw = [];
  req.on('data', (c) => raw.push(c));
  req.on('end', () => {
    const buf = Buffer.concat(raw);
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    if (req.method === 'OPTIONS') return send(res, 204);
    let body = {};
    try { body = buf.length && !p.startsWith('/storage') ? JSON.parse(buf.toString()) : {}; } catch {}
    const tok = (req.headers.authorization || '').replace('Bearer ', '');
    const uid = tokens.get(tok);
    const me = db.members.find((m) => m.user_id === uid);
    const log = (s) => process.env.VERBOSE && console.log(s);
    log(`${req.method} ${req.url}`);

    // ---- auth
    if (p === '/auth/v1/signup') {
      if (db.users.some((u) => u.email === body.email)) return send(res, 422, { code: 'user_already_exists', msg: 'User already registered' });
      const u = { id: crypto.randomUUID(), email: body.email, password: body.password, meta: body.data || {} };
      db.users.push(u);
      return send(res, 200, session(u));
    }
    if (p === '/auth/v1/token') {
      const u = db.users.find((x) => x.email === body.email && x.password === body.password);
      if (!u) return send(res, 400, { code: 'invalid_credentials', error: 'invalid_grant', error_description: 'Invalid login credentials', msg: 'Invalid login credentials' });
      return send(res, 200, session(u));
    }
    if (p === '/auth/v1/user') {
      const u = db.users.find((x) => x.id === uid);
      return u ? send(res, 200, pubUser(u)) : send(res, 401, { msg: 'no user' });
    }
    if (p === '/auth/v1/logout') return send(res, 204);

    // ---- storage
    if (p.startsWith('/storage/v1/object/photos/')) {
      const path = p.slice('/storage/v1/object/photos/'.length);
      if (!me || !path.startsWith(me.office_id + '/')) return send(res, 403, { message: 'new row violates row-level security policy' });
      db.uploads.push({ path, bytes: buf.length, type: req.headers['content-type'] });
      return send(res, 200, { Key: `photos/${path}` });
    }

    if (p === '/storage/v1/object/list/photos') return send(res, 200, db.uploads.filter((u) => me && u.path.startsWith(me.office_id + '/')).map((u) => ({ name: u.path.split('/')[1] })));
    if (p === '/storage/v1/object/photos' && req.method === 'DELETE') {
      const pre = JSON.parse(buf.toString() || '{}').prefixes || [];
      db.uploads = db.uploads.filter((u) => !pre.includes(u.path));
      return send(res, 200, pre.map((name) => ({ name })));
    }

    // ---- rpc
    if (p === '/rest/v1/rpc/delete_account') {
      if (!uid) return send(res, 401, { message: 'Giriş yapılmamış' });
      if (me && me.role === 'owner') {
        const heir = db.members.filter((x) => x.office_id === me.office_id && x.user_id !== uid).sort((a, b) => a.joined_at.localeCompare(b.joined_at))[0];
        if (heir) heir.role = 'owner';
        else for (const k of ['offices', 'members', 'listings', 'clients', 'appts', 'tasks', 'activity']) db[k] = db[k].filter((r) => (k === 'offices' ? r.id : r.office_id) !== me.office_id);
      }
      db.members = db.members.filter((x) => x.user_id !== uid);
      db.users = db.users.filter((x) => x.id !== uid);
      return send(res, 204);
    }
    if (p === '/rest/v1/rpc/create_office' || p === '/rest/v1/rpc/join_office') {
      if (!uid) return send(res, 401, { message: 'Giriş yapılmamış' });
      if (me) return send(res, 400, { code: 'P0001', message: 'Zaten bir ofise üyesiniz' });
      let o;
      if (p.endsWith('create_office')) {
        o = { id: crypto.randomUUID(), name: body.p_name, tel: '', join_code: crypto.randomBytes(3).toString('hex').toUpperCase() };
        db.offices.push(o);
      } else {
        o = db.offices.find((x) => x.join_code === String(body.p_code).trim().toUpperCase());
        if (!o) return send(res, 400, { code: 'P0001', message: 'Davet kodu bulunamadı' });
      }
      db.members.push({ office_id: o.id, user_id: uid, name: body.p_member_name, role: p.endsWith('create_office') ? 'owner' : 'agent', joined_at: new Date().toISOString() });
      return send(res, 200, o);
    }
    if (p === '/rest/v1/rpc/new_join_code') {
      const o = db.offices.find((x) => me && x.id === me.office_id);
      o.join_code = crypto.randomBytes(3).toString('hex').toUpperCase();
      return send(res, 200, o.join_code);
    }

    // ---- tablolar
    const m = p.match(/^\/rest\/v1\/(\w+)$/);
    if (!m) return send(res, 404, { message: 'not found ' + p });
    const t = m[1];
    if (!db[t]) return send(res, 404, { message: 'no table ' + t });
    const f = filters(url.searchParams);
    const mine = (r) => (t === 'offices' ? me && r.id === me.office_id : me && r.office_id === me.office_id);

    if (req.method === 'GET') {
      let rows = t === 'members' && url.searchParams.get('user_id') ? db.members.filter(f) : db[t].filter((r) => mine(r) && f(r));
      if (t === 'members' && (url.searchParams.get('select') || '').includes('offices(')) {
        rows = rows.map((r) => ({ ...r, offices: db.offices.find((o) => o.id === r.office_id) }));
      }
      const lim = Number(url.searchParams.get('limit') || 0);
      return send(res, 200, lim ? rows.slice(0, lim) : rows);
    }
    if (req.method === 'POST') {
      if (!me) return send(res, 403, { code: '42501', message: 'row-level security' });
      const ignore = (req.headers.prefer || '').includes('ignore-duplicates');
      for (const r of Array.isArray(body) ? body : [body]) {
        const i = db[t].findIndex((x) => x.id === r.id);
        if (i >= 0 && db[t][i].office_id !== me.office_id) return send(res, 403, { code: '42501', message: 'row-level security' });
        const row = { ...r, office_id: me.office_id, user_id: t === 'activity' ? uid : undefined, updated_at: new Date().toISOString() };
        if (t === 'appts' && row.client_id && !db.clients.some((c) => c.id === row.client_id))
          return send(res, 409, { code: '23503', message: 'insert or update on table "appts" violates foreign key constraint' });
        if (i >= 0) { if (!ignore) db[t][i] = { ...db[t][i], ...row }; } else db[t].push(row);
      }
      return send(res, 201);
    }
    if (req.method === 'PATCH') {
      for (const r of db[t].filter((r) => mine(r) && f(r))) Object.assign(r, body);
      return send(res, 204);
    }
    if (req.method === 'DELETE') {
      const before = db[t].length;
      db[t] = db[t].filter((r) => !(mine(r) && f(r)));
      if (t === 'clients') for (const a of db.appts) if (!db.clients.some((c) => c.id === a.client_id)) a.client_id = null;
      return send(res, 204, undefined, { 'x-deleted': String(before - db[t].length) });
    }
    send(res, 405, {});
  });
});

server.on('upgrade', (req, sock) => sock.destroy()); // canlı güncelleme yok
server.listen(Number(process.env.PORT || 54321), () => console.log('mock supabase ready'));
module.exports = { db, server };
