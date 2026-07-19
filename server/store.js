// server/store.js — persistent store. Uses better-sqlite3 locally; falls back to
// in-memory JSON when the native module isn't available (e.g. Vercel serverless).
const path = require('path');
const fs = require('fs');

let db = null;
let mem = null;

function initSqlite() {
  try {
    const Database = require('better-sqlite3');
    const dbPath = path.join(__dirname, '..', 'data', 'nas.db');
    db = new Database(dbPath);
    db.pragma('journal_mode = WAL');
    db.exec(`
      CREATE TABLE IF NOT EXISTS stores (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, category TEXT, data TEXT, created INTEGER);
      CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, store_id INTEGER, product TEXT, buyer TEXT, email TEXT, amount REAL, status TEXT, created INTEGER);
      CREATE TABLE IF NOT EXISTS members (id INTEGER PRIMARY KEY AUTOINCREMENT, store_id INTEGER, name TEXT, email TEXT, created INTEGER);
      CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, store_id INTEGER, title TEXT, type TEXT, whenAt TEXT, created INTEGER);
      CREATE TABLE IF NOT EXISTS ghrepos (id INTEGER PRIMARY KEY AUTOINCREMENT, repo TEXT, full_name TEXT, url TEXT, stars INTEGER, language TEXT, data TEXT, created INTEGER);
    `);
    return true;
  } catch (e) {
    mem = { stores: [], orders: [], members: [], events: [], seq: { stores: 1, orders: 1, members: 1, events: 1 } };
    return false;
  }
}
initSqlite();

const isSqlite = () => !!db;

function insert(table, obj) {
  const created = Date.now();
  if (db) {
    const cols = Object.keys(obj);
    const stmt = db.prepare(`INSERT INTO ${table} (${cols.join(',')},created) VALUES (${cols.map(() => '?').join(',')},?)`);
    const info = stmt.run(...cols.map(c => obj[c]), created);
    return Object.assign({ id: info.lastInsertRowid, created }, obj);
  }
  const id = mem.seq[table]++;
  const row = Object.assign({ id, created }, obj);
  mem[table].push(row);
  return row;
}

function all(table, whereCol, whereVal) {
  if (db) {
    if (whereCol) return db.prepare(`SELECT * FROM ${table} WHERE ${whereCol}=? ORDER BY id DESC`).all(whereVal);
    return db.prepare(`SELECT * FROM ${table} ORDER BY id DESC`).all();
  }
  let rows = mem[table].slice().reverse();
  if (whereCol) rows = rows.filter(r => String(r[whereCol]) === String(whereVal));
  return rows;
}

function get(table, id) {
  if (db) return db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(id);
  return mem[table].find(r => r.id === +id);
}

function update(table, id, obj) {
  if (db) {
    const cols = Object.keys(obj);
    db.prepare(`UPDATE ${table} SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`).run(...cols.map(c => obj[c]), id);
    return get(table, id);
  }
  const row = mem[table].find(r => r.id === +id);
  if (row) Object.assign(row, obj);
  return row;
}

module.exports = { insert, all, get, update, isSqlite };
