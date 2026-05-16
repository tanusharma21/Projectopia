import pg from 'pg';

const { Pool } = pg;

// Railway injects DATABASE_URL automatically when you add a Postgres plugin
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// run: for INSERT / UPDATE / DELETE
// Returns { id, changes } to stay compatible with the old sqlite API
export const run = async (sql, params = []) => {
  const result = await pool.query(sql, params);
  // If query has RETURNING id, grab it; otherwise use rowCount
  const row = result.rows[0];
  return { id: row?.id ?? null, changes: result.rowCount };
};

// get: fetch a single row
export const get = async (sql, params = []) => {
  const result = await pool.query(sql, params);
  return result.rows[0] ?? null;
};

// all: fetch multiple rows
export const all = async (sql, params = []) => {
  const result = await pool.query(sql, params);
  return result.rows;
};

export async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id               SERIAL PRIMARY KEY,
      name             TEXT NOT NULL,
      email            TEXT UNIQUE NOT NULL,
      password         TEXT NOT NULL,
      role             TEXT NOT NULL CHECK(role IN ('Admin','Member')),
      employment_type  TEXT NOT NULL CHECK(employment_type IN ('Employee','Intern')),
      staff_id         TEXT NOT NULL,
      created_at       TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS projects (
      id          SERIAL PRIMARY KEY,
      name        TEXT NOT NULL,
      description TEXT,
      deadline    TEXT,
      status      TEXT DEFAULT 'Active' CHECK(status IN ('Active','Completed','On Hold')),
      created_by  INTEGER REFERENCES users(id),
      created_at  TIMESTAMPTZ DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS project_members (
      project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      user_id    INTEGER NOT NULL REFERENCES users(id)    ON DELETE CASCADE,
      PRIMARY KEY (project_id, user_id)
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id          SERIAL PRIMARY KEY,
      title       TEXT NOT NULL,
      description TEXT,
      project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      assigned_to INTEGER REFERENCES users(id),
      status      TEXT DEFAULT 'Todo'   CHECK(status   IN ('Todo','In Progress','Done')),
      priority    TEXT DEFAULT 'Medium' CHECK(priority IN ('Low','Medium','High')),
      due_date    TEXT,
      created_at  TIMESTAMPTZ DEFAULT NOW()
    )
  `);
}
