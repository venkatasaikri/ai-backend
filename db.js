// db.js
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');

async function initDB() {
  // Open a connection to an SQLite file
  const db = await open({
    filename: './database.sqlite',
    driver: sqlite3.Database
  });

  // Create tables according to mandatory schema
  await db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id TEXT,
      role TEXT CHECK(role IN ('user', 'assistant')),
      content TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    );
  `);

  return db;
}

module.exports = initDB;