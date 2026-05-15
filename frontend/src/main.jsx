import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Briefcase, CheckCircle, Clock, FolderKanban, LogOut, Shield, Users } from 'lucide-react';
import './styles.css';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const statuses = ['Todo', 'In Progress', 'Done'];
const priorities = ['Low', 'Medium', 'High'];

function request(path, options = {}) {
  const token = localStorage.getItem('projectopia_token');
  return fetch(`${API}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  }).then(async (res) => {
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || 'Request failed.');
    return data;
  });
}

function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    name: '', email: '', password: '', role: 'Member', employmentType: 'Employee', staffId: '', accessCode: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/signup';
      const data = await request(endpoint, { method: 'POST', body: JSON.stringify(form) });
      localStorage.setItem('projectopia_token', data.token);
      localStorage.setItem('projectopia_user', JSON.stringify(data.user));
      onAuth(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const update = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <main className="auth-page">
      <section className="auth-hero">
        <div className="brand-mark"><Briefcase size={34} /></div>
        <h1>Projectopia</h1>
        <p>Professional project, team, and task management for verified employees and interns.</p>
        <div className="rule-box"><Shield size={18} /> Access is restricted to authorized employees and interns only.</div>
      </section>
      <section className="auth-card">
        <div className="tabs">
          <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Login</button>
          <button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => setMode('signup')}>Signup</button>
        </div>
        <form onSubmit={submit}>
          {mode === 'signup' && <input placeholder="Full name" value={form.name} onChange={e => update('name', e.target.value)} required />}
          <input placeholder="Work email" type="email" value={form.email} onChange={e => update('email', e.target.value)} required />
          <input placeholder="Password" type="password" value={form.password} onChange={e => update('password', e.target.value)} required />
          {mode === 'signup' && (
            <>
              <div className="row">
                <select value={form.role} onChange={e => update('role', e.target.value)}>
                  <option>Member</option><option>Admin</option>
                </select>
                <select value={form.employmentType} onChange={e => update('employmentType', e.target.value)}>
                  <option>Employee</option><option>Intern</option>
                </select>
              </div>
              <input placeholder="Employee or intern ID" value={form.staffId} onChange={e => update('staffId', e.target.value)} required />
              <input placeholder="Organization access code" value={form.accessCode} onChange={e => update('accessCode', e.target.value)} required />
              <p className="hint">Default access code for local testing: PROJECTOPIA-2026. Change it in backend/.env for real use.</p>
            </>
          )}
          {error && <p className="error">{error}</p>}
          <button className="primary" disabled={loading}>{loading ? 'Please wait' : mode === 'login' ? 'Login' : 'Create account'}</button>
        </form>
      </section>
    </main>
  );
}

function StatCard({ icon, label, value }) {
  return <div className="stat"><div>{icon}</div><span>{label}</span><strong>{value}</strong></div>;
}

function PageHeader({ title, text, badge }) {
  return (
    <header className="topbar">
      <div><h1>{title}</h1><p>{text}</p></div>
      {badge && <div className="badge">{badge}</div>}
    </header>
  );
}

function DashboardPage({ dashboard, tasks, user }) {
  const progress = useMemo(() => {
    if (!tasks.length) return 0;
    return Math.round((tasks.filter(t => t.status === 'Done').length / tasks.length) * 100);
  }, [tasks]);

  const recentTasks = tasks.slice(0, 5);

  return (
    <>
      <PageHeader title="Dashboard" text="View task totals, overdue work, and overall project progress." badge={user.role} />
      <section className="grid stats-grid">
        <StatCard icon={<FolderKanban />} label="Total tasks" value={dashboard.counts.totalTasks || 0} />
        <StatCard icon={<Clock />} label="In progress" value={dashboard.counts.inProgress || 0} />
        <StatCard icon={<CheckCircle />} label="Completed" value={dashboard.counts.done || 0} />
        <StatCard icon={<Users />} label="Overdue" value={dashboard.counts.overdue || 0} />
      </section>
      <section className="panel">
        <div className="panel-head"><h2>Overall progress</h2><span>{progress}% completed</span></div>
        <div className="progress"><div style={{ width: `${progress}%` }} /></div>
      </section>
      <section className="panel">
        <div className="panel-head"><h2>Recent tasks</h2><span>{recentTasks.length} shown</span></div>
        {recentTasks.length ? (
          <div className="compact-list">
            {recentTasks.map(t => <div key={t.id}><strong>{t.title}</strong><span>{t.status} · {t.project_name || 'No project'}</span></div>)}
          </div>
        ) : <p className="empty-text">No tasks are available yet.</p>}
      </section>
    </>
  );
}

function ProjectsPage({ projects, isAdmin, deleteProject }) {
  return (
    <>
      <PageHeader title="Projects" text="Review all active, completed, and on-hold projects." />
      <section className="panel">
        <div className="panel-head"><h2>Project records</h2><span>{projects.length} records</span></div>
        {projects.length ? (
          <div className="cards">
            {projects.map(p => (
              <article className="card" key={p.id}>
                <h3>{p.name}</h3>
                <p>{p.description || 'No description added.'}</p>
                <div className="meta"><span>{p.status}</span><span>{p.deadline || 'No deadline'}</span></div>
                {isAdmin && <button className="danger" onClick={() => deleteProject(p.id)}>Delete</button>}
              </article>
            ))}
          </div>
        ) : <p className="empty-text">No projects have been created yet.</p>}
      </section>
    </>
  );
}

function TasksPage({ tasks, isAdmin, updateTaskStatus, deleteTask }) {
  return (
    <>
      <PageHeader title="Tasks" text="Create accountability by checking assignments, due dates, priorities, and status." />
      <section className="panel">
        <div className="panel-head"><h2>Task records</h2><span>{tasks.length} records</span></div>
        {tasks.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Task</th><th>Project</th><th>Assigned to</th><th>Status</th><th>Priority</th><th>Due date</th><th>Action</th></tr></thead>
              <tbody>
                {tasks.map(t => (
                  <tr key={t.id}>
                    <td><strong>{t.title}</strong><small>{t.description}</small></td>
                    <td>{t.project_name}</td>
                    <td>{t.assignee_name || 'Unassigned'}</td>
                    <td><select value={t.status} onChange={e => updateTaskStatus(t, e.target.value)}>{statuses.map(s => <option key={s}>{s}</option>)}</select></td>
                    <td>{t.priority}</td>
                    <td>{t.due_date || 'No date'}</td>
                    <td>{isAdmin ? <button className="danger" onClick={() => deleteTask(t.id)}>Delete</button> : <span>Update status</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="empty-text">No tasks have been created yet.</p>}
      </section>
    </>
  );
}

function ManagementPage({ projects, users, projectForm, setProjectForm, taskForm, setTaskForm, createProject, createTask }) {
  return (
    <>
      <PageHeader title="Management" text="Admin workspace for creating projects, assigning members, and creating tasks." />
      <section className="forms-grid">
        <form className="panel" onSubmit={createProject}>
          <h2>Create project</h2>
          <input placeholder="Project name" value={projectForm.name} onChange={e => setProjectForm({ ...projectForm, name: e.target.value })} required />
          <textarea placeholder="Project description" value={projectForm.description} onChange={e => setProjectForm({ ...projectForm, description: e.target.value })} />
          <div className="row">
            <input type="date" value={projectForm.deadline} onChange={e => setProjectForm({ ...projectForm, deadline: e.target.value })} />
            <select value={projectForm.status} onChange={e => setProjectForm({ ...projectForm, status: e.target.value })}><option>Active</option><option>Completed</option><option>On Hold</option></select>
          </div>
          <select multiple value={projectForm.memberIds} onChange={e => setProjectForm({ ...projectForm, memberIds: Array.from(e.target.selectedOptions, o => o.value) })}>
            {users.map(u => <option key={u.id} value={u.id}>{u.name} ({u.role})</option>)}
          </select>
          <button className="primary">Save project</button>
        </form>

        <form className="panel" onSubmit={createTask}>
          <h2>Create and assign task</h2>
          <input placeholder="Task title" value={taskForm.title} onChange={e => setTaskForm({ ...taskForm, title: e.target.value })} required />
          <textarea placeholder="Task description" value={taskForm.description} onChange={e => setTaskForm({ ...taskForm, description: e.target.value })} />
          <div className="row">
            <select value={taskForm.projectId} onChange={e => setTaskForm({ ...taskForm, projectId: e.target.value })} required>
              <option value="">Select project</option>{projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
            <select value={taskForm.assignedTo} onChange={e => setTaskForm({ ...taskForm, assignedTo: e.target.value })}>
              <option value="">Unassigned</option>{users.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
          <div className="row">
            <select value={taskForm.status} onChange={e => setTaskForm({ ...taskForm, status: e.target.value })}>{statuses.map(s => <option key={s}>{s}</option>)}</select>
            <select value={taskForm.priority} onChange={e => setTaskForm({ ...taskForm, priority: e.target.value })}>{priorities.map(p => <option key={p}>{p}</option>)}</select>
            <input type="date" value={taskForm.dueDate} onChange={e => setTaskForm({ ...taskForm, dueDate: e.target.value })} />
          </div>
          <button className="primary">Save task</button>
        </form>
      </section>
    </>
  );
}

function TeamPage({ users }) {
  return (
    <>
      <PageHeader title="Team" text="View verified employees and interns who can use Projectopia." />
      <section className="panel">
        <div className="panel-head"><h2>Authorized users</h2><span>{users.length} users</span></div>
        {users.length ? (
          <div className="cards">
            {users.map(u => (
              <article className="card" key={u.id}>
                <h3>{u.name}</h3>
                <p>{u.email}</p>
                <div className="meta"><span>{u.role}</span><span>{u.employment_type}</span></div>
              </article>
            ))}
          </div>
        ) : <p className="empty-text">No team members are available yet.</p>}
      </section>
    </>
  );
}

function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('projectopia_user') || 'null'));
  const [activePage, setActivePage] = useState('dashboard');
  const [dashboard, setDashboard] = useState({ counts: {}, tasks: [] });
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [message, setMessage] = useState('');
  const [projectForm, setProjectForm] = useState({ name: '', description: '', deadline: '', status: 'Active', memberIds: [] });
  const [taskForm, setTaskForm] = useState({ title: '', description: '', projectId: '', assignedTo: '', status: 'Todo', priority: 'Medium', dueDate: '' });

  const isAdmin = user?.role === 'Admin';

  const loadAll = async () => {
    if (!user) return;
    const [dash, prjs, tsks, usrs] = await Promise.all([
      request('/dashboard'), request('/projects'), request('/tasks'), request('/users')
    ]);
    setDashboard(dash); setProjects(prjs); setTasks(tsks); setUsers(usrs);
  };

  const logout = () => {
    localStorage.removeItem('projectopia_token');
    localStorage.removeItem('projectopia_user');
    setUser(null);
    setActivePage('dashboard');
  };

  useEffect(() => { loadAll().catch(() => logout()); }, [user?.id]);

  const createProject = async (e) => {
    e.preventDefault(); setMessage('');
    await request('/projects', { method: 'POST', body: JSON.stringify(projectForm) });
    setProjectForm({ name: '', description: '', deadline: '', status: 'Active', memberIds: [] });
    setMessage('Project created successfully.');
    setActivePage('projects');
    loadAll();
  };

  const createTask = async (e) => {
    e.preventDefault(); setMessage('');
    await request('/tasks', { method: 'POST', body: JSON.stringify(taskForm) });
    setTaskForm({ title: '', description: '', projectId: '', assignedTo: '', status: 'Todo', priority: 'Medium', dueDate: '' });
    setMessage('Task created successfully.');
    setActivePage('tasks');
    loadAll();
  };

  const updateTaskStatus = async (task, status) => {
    const body = isAdmin ? { ...task, projectId: task.project_id, assignedTo: task.assigned_to, dueDate: task.due_date, status } : { status };
    await request(`/tasks/${task.id}`, { method: 'PUT', body: JSON.stringify(body) });
    loadAll();
  };

  const deleteTask = async (id) => { await request(`/tasks/${id}`, { method: 'DELETE' }); loadAll(); };
  const deleteProject = async (id) => { await request(`/projects/${id}`, { method: 'DELETE' }); loadAll(); };

  if (!user) return <AuthScreen onAuth={setUser} />;

  const navItems = [
    ['dashboard', 'Dashboard'],
    ['projects', 'Projects'],
    ['tasks', 'Tasks'],
    ['team', 'Team'],
    ...(isAdmin ? [['management', 'Management']] : [])
  ];

  const renderPage = () => {
    if (activePage === 'projects') return <ProjectsPage projects={projects} isAdmin={isAdmin} deleteProject={deleteProject} />;
    if (activePage === 'tasks') return <TasksPage tasks={tasks} isAdmin={isAdmin} updateTaskStatus={updateTaskStatus} deleteTask={deleteTask} />;
    if (activePage === 'team') return <TeamPage users={users} />;
    if (activePage === 'management' && isAdmin) {
      return <ManagementPage projects={projects} users={users} projectForm={projectForm} setProjectForm={setProjectForm} taskForm={taskForm} setTaskForm={setTaskForm} createProject={createProject} createTask={createTask} />;
    }
    return <DashboardPage dashboard={dashboard} tasks={tasks} user={user} />;
  };

  return (
    <main className="app-shell">
      <aside>
        <div className="side-brand"><Briefcase /> <h2>Projectopia</h2></div>
        <nav>
          {navItems.map(([key, label]) => (
            <button key={key} type="button" className={activePage === key ? 'active' : ''} onClick={() => { setActivePage(key); setMessage(''); }}>
              {label}
            </button>
          ))}
        </nav>
        <div className="profile">
          <strong>{user.name}</strong>
          <span>{user.role} · {user.employment_type}</span>
          <button onClick={logout}><LogOut size={16} /> Logout</button>
        </div>
      </aside>
      <section className="content">
        {message && <div className="success">{message}</div>}
        {renderPage()}
      </section>
    </main>
  );
}

createRoot(document.getElementById('root')).render(<App />);
