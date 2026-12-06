import { createHash, randomBytes } from 'node:crypto';
import pg from 'pg';
import { attachDatabasePool } from '@vercel/functions';
import { wishlists } from '../../../data/wishlist';

const COOKIE = 'martib_wish_v1';
const IDS = Object.values(wishlists).flatMap((items) => items.map(({ id }) => id));
const allowed = new Set(IDS);
const prod = process.env.NODE_ENV === 'production';
let pool;
let initialized;

export const config = { api: { bodyParser: { sizeLimit: '1kb' } } };

function database() {
  if (!process.env.DATABASE_URL) throw new Error('Wishlist database not configured');
  if (!pool) {
    pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      max: 2,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 7000,
    });
    attachDatabasePool(pool);
    pool.on('error', () => console.error('Wishlist database idle connection closed.'));
  }
  return pool;
}

function ensureTable(db) {
  if (!initialized) {
    initialized = (async () => {
      const conn = await db.connect();
      try {
        await conn.query('BEGIN');
        await conn.query('SELECT pg_advisory_xact_lock(429078, 607181)');
        await conn.query(`CREATE TABLE IF NOT EXISTS martib_wishlist_reservations (
          item_id text PRIMARY KEY,
          owner_hash text NOT NULL,
          reserved_at timestamptz NOT NULL DEFAULT now()
        )`);
        await conn.query('COMMIT');
      } catch (error) {
        try { await conn.query('ROLLBACK'); } catch {}
        throw error;
      } finally { conn.release(); }
    })().catch((err) => { initialized = undefined; throw err; });
  }
  return initialized;
}

function hash(value) {
  return value ? createHash('sha256').update(value).digest('hex') : null;
}

function validOrigin(req) {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin || !host) return false;
  try {
    const site = new URL(origin);
    return site.host === host && (site.protocol === 'https:' || (!prod && site.protocol === 'http:'));
  } catch { return false; }
}

async function current(db, ownerHash) {
  const { rows } = await db.query(
    'SELECT item_id, owner_hash = $1 AS mine FROM martib_wishlist_reservations WHERE item_id = ANY($2::text[])',
    [ownerHash, IDS],
  );
  return Object.fromEntries(rows.map(({ item_id, mine }) => [item_id, mine ? 'mine' : 'taken']));
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).end();
  }
  const action = req.body?.action;
  const id = req.body?.id;
  if (req.method === 'POST') {
    if (!validOrigin(req)) return res.status(403).json({ error: 'Invalid origin' });
    if (!allowed.has(id) || !['reserve', 'release'].includes(action)) {
      return res.status(400).json({ error: 'Invalid reservation' });
    }
  }

  let token = req.cookies[COOKIE];
  if (!/^[a-f0-9]{64}$/.test(token || '')) token = null;
  try {
    const db = database();
    await ensureTable(db);
    if (req.method === 'GET') return res.json({ reservations: await current(db, hash(token)) });

    if (action === 'reserve' && !token) {
      token = randomBytes(32).toString('hex');
      res.setHeader('Set-Cookie', COOKIE + '=' + token +
        '; Path=/api/wishlist; Max-Age=31536000; HttpOnly; SameSite=Lax' +
        (prod ? '; Secure' : ''));
    }
    const ownerHash = hash(token);
    if (action === 'reserve') {
      await db.query(`INSERT INTO martib_wishlist_reservations (item_id, owner_hash)
        VALUES ($1, $2) ON CONFLICT (item_id) DO NOTHING`, [id, ownerHash]);
    } else if (ownerHash) {
      await db.query('DELETE FROM martib_wishlist_reservations WHERE item_id = $1 AND owner_hash = $2', [id, ownerHash]);
    }
    const reservations = await current(db, ownerHash);
    const conflict = action === 'reserve' ? reservations[id] !== 'mine' : Boolean(reservations[id]);
    return res.status(conflict ? 409 : 200).json({ reservations, conflict });
  } catch (error) {
    console.error('Wishlist reservation unavailable', error.code || error.name);
    return res.status(503).json({ error: 'Reservations unavailable' });
  }
}
