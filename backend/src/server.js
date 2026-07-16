import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import path from 'path';
import { fileURLToPath } from 'url';

import { initDb, run, get, all } from './db.js';
import { auth, adminOnly } from './middleware.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();  // ← must come FIRST before any app.use()

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;
const ACCESS_CODE = process.env.ACCESS_CODE || 'PROJECTOPIA-2026';

// Refuse to start with no signing secret instead of silently falling back to a
// hardcoded value that would otherwise sit in public source code.
if (!JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is not set. Set it in your .env file (see .env.example).');
  process.exit(1);
}

app.use(cors());
app.use(express.json());

// ── Serve built React frontend (from vite build output) ──────────────────────
const frontendDist = path.join(__dirname, '../../frontend/dist');
app.use(express.static(frontendDist));

// ── Rate limiting ─────────────────────────────────────────────────────────────
// Limits brute-force login attempts and access-code guessing on signup.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,                  // 10 attempts per IP per window
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again in a few minutes.' }
});

// ── Helpers ───────────────────────────────────────────────────────────────────
const signToken = (user) =>
  jwt.sign(
    { id: user.id, role: user.role, name: user.name, email: user.email },
    JWT_SECRET,
    { expiresIn: '2d' }
  );

const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  employment_type: u.employment_type,
  staff_id: u.staff_id
});

// ── Health ────────────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => res.json({ status: 'ok', app: 'Projectopia' }));

// ── Auth ──────────────────────────────────────────────────────────────────────
app.post('/api/auth/signup', authLimiter, async (req, res) => {
  try {
    const { name, email, password, employmentType, staffId, accessCode } = req.body;

    if (!name || !email || !password || !employmentType || !staffId || !accessCode)
      return res.status(400).json({ message: 'All signup fields are required.' });

    if (accessCode !== ACCESS_CODE)
      return res.status(403).json({ message: 'Only authorized employees and interns can create an account.' });

    if (!['Employee', 'Intern'].includes(employmentType))
      return res.status(400).json({ message: 'Only employees and interns can register.' });

    if (password.length < 6)
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });

    // The role is decided by the server, never by the client:
    // the very first account created becomes Admin (initial setup), and every
    // account after that starts as a Member. An existing Admin can promote
    // someone later via PUT /api/users/:id/role.
    const { count } = await get('SELECT COUNT(*)::int AS count FROM users');
    const role = count === 0 ? 'Admin' : 'Member';

    const hashed = await bcrypt.hash(password, 10);

    const result = await run(
      `INSERT INTO users (name, email, password, role, employment_type, staff_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [name.trim(), email.toLowerCase().trim(), hashed, role, employmentType, staffId.trim()]
    );

    const user = await get('SELECT * FROM users WHERE id = $1', [result.id]);
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    if (err.message && err.message.includes('unique') || err.code === '23505')
      return res.status(409).json({ message: 'An account with this email already exists.' });
    console.error('Signup error:', err);
    res.status(500).json({ message: 'Signup failed.' });
  }
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ message: 'Email and password are required.' });

    const user = await get('SELECT * FROM users WHERE email = $1', [email.toLowerCase().trim()]);

    if (!user || !(await bcrypt.compare(password, user.password)))
      return res.status(401).json({ message: 'Invalid email or password.' });

    res.json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ message: 'Login failed.' });
  }
});

// ── Users ─────────────────────────────────────────────────────────────────────
app.get('/api/users', auth, async (_req, res) => {
  try {
    const users = await all(
      'SELECT id, name, email, role, employment_type, staff_id FROM users ORDER BY name'
    );
    res.json(users);
  } catch (err) {
    console.error('Users fetch error:', err);
    res.status(500).json({ message: 'Failed to fetch users.' });
  }
});

app.put('/api/users/:id/role', auth, adminOnly, async (req, res) => {
  try {
    const { role } = req.body;
    if (!['Admin', 'Member'].includes(role))
      return res.status(400).json({ message: 'Invalid role.' });

    await run('UPDATE users SET role = $1 WHERE id = $2', [role, req.params.id]);
    res.json({ message: 'Role updated.' });
  } catch (err) {
    console.error('Role update error:', err);
    res.status(500).json({ message: 'Failed to update role.' });
  }
});

// ── Dashboard ─────────────────────────────────────────────────────────────────
app.get('/api/dashboard', auth, async (req, res) => {
  try {
    const isAdmin = req.user.role === 'Admin';
    const scope = isAdmin ? '' : 'WHERE t.assigned_to = $1';
    const params = isAdmin ? [] : [req.user.id];

    const tasks = await all(
      `SELECT t.*, p.name AS project_name, u.name AS assignee_name
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       LEFT JOIN users u ON u.id = t.assigned_to
       ${scope}`,
      params
    );

    const today = new Date().toISOString().slice(0, 10);
    const counts = {
      totalTasks: tasks.length,
      todo: tasks.filter((t) => t.status === 'Todo').length,
      inProgress: tasks.filter((t) => t.status === 'In Progress').length,
      done: tasks.filter((t) => t.status === 'Done').length,
      overdue: tasks.filter((t) => t.due_date && t.due_date < today && t.status !== 'Done').length
    };

    res.json({ counts, tasks });
  } catch (err) {
    console.error('Dashboard error:', err);
    res.status(500).json({ message: 'Failed to load dashboard.' });
  }
});

// ── Projects ──────────────────────────────────────────────────────────────────
app.get('/api/projects', auth, async (_req, res) => {
  try {
    const projects = await all(
      `SELECT p.*, u.name AS owner_name,
        COALESCE(
          array_agg(pm.user_id) FILTER (WHERE pm.user_id IS NOT NULL), '{}'
        ) AS member_ids
       FROM projects p
       LEFT JOIN users u ON u.id = p.created_by
       LEFT JOIN project_members pm ON pm.project_id = p.id
       GROUP BY p.id, u.name
       ORDER BY p.created_at DESC`
    );
    res.json(projects);
  } catch (err) {
    console.error('Projects fetch error:', err);
    res.status(500).json({ message: 'Failed to fetch projects.' });
  }
});

app.post('/api/projects', auth, adminOnly, async (req, res) => {
  try {
    const { name, description, deadline, status } = req.body;
    if (!name) return res.status(400).json({ message: 'Project name is required.' });

    const result = await run(
      `INSERT INTO projects (name, description, deadline, status, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [name.trim(), description || '', deadline || null, status || 'Active', req.user.id]
    );

    const allUsers = await all('SELECT id FROM users');
    const uniqueIds = [...new Set([req.user.id, ...allUsers.map((u) => u.id)])];

    for (const id of uniqueIds) {
      await run(
        'INSERT INTO project_members (project_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [result.id, id]
      );
    }

    const project = await get('SELECT * FROM projects WHERE id = $1', [result.id]);
    res.status(201).json(project);
  } catch (err) {
    console.error('Project create error:', err);
    res.status(500).json({ message: 'Failed to create project.' });
  }
});

app.put('/api/projects/:id', auth, adminOnly, async (req, res) => {
  try {
    const { name, description, deadline, status, memberIds = [] } = req.body;

    await run(
      `UPDATE projects SET name = $1, description = $2, deadline = $3, status = $4 WHERE id = $5`,
      [name, description || '', deadline || null, status || 'Active', req.params.id]
    );

    await run('DELETE FROM project_members WHERE project_id = $1', [req.params.id]);

    const uniqueIds = [...new Set([req.user.id, ...memberIds.map(Number).filter(Boolean)])];
    for (const id of uniqueIds) {
      await run(
        'INSERT INTO project_members (project_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [req.params.id, id]
      );
    }

    res.json({ message: 'Project updated.' });
  } catch (err) {
    console.error('Project update error:', err);
    res.status(500).json({ message: 'Failed to update project.' });
  }
});

app.delete('/api/projects/:id', auth, adminOnly, async (req, res) => {
  try {
    await run('DELETE FROM projects WHERE id = $1', [req.params.id]);
    res.json({ message: 'Project deleted.' });
  } catch (err) {
    console.error('Project delete error:', err);
    res.status(500).json({ message: 'Failed to delete project.' });
  }
});

// ── Tasks ─────────────────────────────────────────────────────────────────────
app.get('/api/tasks', auth, async (_req, res) => {
  try {
    const tasks = await all(
      `SELECT t.*, p.name AS project_name, u.name AS assignee_name
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       LEFT JOIN users u ON u.id = t.assigned_to
       ORDER BY t.created_at DESC`
    );
    res.json(tasks);
  } catch (err) {
    console.error('Tasks fetch error:', err);
    res.status(500).json({ message: 'Failed to fetch tasks.' });
  }
});

app.post('/api/tasks', auth, adminOnly, async (req, res) => {
  try {
    const { title, description, projectId, assignedTo, status, priority, dueDate } = req.body;
    if (!title || !projectId)
      return res.status(400).json({ message: 'Task title and project are required.' });

    const result = await run(
      `INSERT INTO tasks (title, description, project_id, assigned_to, status, priority, due_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [title.trim(), description || '', projectId, assignedTo || null,
       status || 'Todo', priority || 'Medium', dueDate || null]
    );

    const task = await get('SELECT * FROM tasks WHERE id = $1', [result.id]);
    res.status(201).json(task);
  } catch (err) {
    console.error('Task create error:', err);
    res.status(500).json({ message: 'Failed to create task.' });
  }
});

app.put('/api/tasks/:id', auth, async (req, res) => {
  try {
    const existing = await get('SELECT * FROM tasks WHERE id = $1', [req.params.id]);
    if (!existing) return res.status(404).json({ message: 'Task not found.' });

    if (req.user.role !== 'Admin' && existing.assigned_to !== req.user.id)
      return res.status(403).json({ message: 'You can only update your assigned tasks.' });

    if (req.user.role === 'Admin') {
      const { title, description, projectId, assignedTo, status, priority, dueDate } = req.body;
      await run(
        `UPDATE tasks SET title=$1, description=$2, project_id=$3, assigned_to=$4,
         status=$5, priority=$6, due_date=$7 WHERE id=$8`,
        [title, description || '', projectId, assignedTo || null,
         status, priority, dueDate || null, req.params.id]
      );
    } else {
      const { status } = req.body;
      if (!['Todo', 'In Progress', 'Done'].includes(status))
        return res.status(400).json({ message: 'Invalid status.' });
      await run('UPDATE tasks SET status=$1 WHERE id=$2', [status, req.params.id]);
    }

    res.json({ message: 'Task updated.' });
  } catch (err) {
    console.error('Task update error:', err);
    res.status(500).json({ message: 'Failed to update task.' });
  }
});

app.delete('/api/tasks/:id', auth, adminOnly, async (req, res) => {
  try {
    await run('DELETE FROM tasks WHERE id = $1', [req.params.id]);
    res.json({ message: 'Task deleted.' });
  } catch (err) {
    console.error('Task delete error:', err);
    res.status(500).json({ message: 'Failed to delete task.' });
  }
});

// ── SPA fallback — must be LAST ───────────────────────────────────────────────
app.get('*', (_req, res) => {
  res.sendFile(path.join(frontendDist, 'index.html'));
});

// ── Start ─────────────────────────────────────────────────────────────────────
initDb()
  .then(() => {
    app.listen(PORT, () => console.log(`Projectopia API running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Database initialization failed:', err);
    process.exit(1);
  });
