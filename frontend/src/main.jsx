import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Briefcase, CheckCircle, Clock, FolderKanban, LogOut, Shield, Users, ChevronLeft, TrendingUp, AlertCircle } from 'lucide-react';
import './styles.css';

const API = '/api';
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

function initials(name = '') {
  return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
}

function statusChip(status) {
  if (status === 'Done') return 'chip chip-green';
  if (status === 'In Progress') return 'chip chip-blue';
  if (status === 'Active') return 'chip chip-blue';
  if (status === 'On Hold') return 'chip chip-amber';
  if (status === 'Completed') return 'chip chip-green';
  return 'chip chip-gray';
}

function priorityChip(priority) {
  if (priority === 'High') return 'chip chip-red';
  if (priority === 'Medium') return 'chip chip-amber';
  return 'chip chip-gray';
}

/* ─── AUTH SCREEN ────────────────────────────────────────────── */
function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({
    name: '', email: '', password: '',
    employmentType: 'Employee', staffId: '', accessCode: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/auth/login' : '/auth/signup';
      const data = await request(endpoint, { method: 'POST', body: JSON.stringify(form) });
      localStorage.setItem('projectopia_token', data.token);
      localStorage.setItem('projectopia_user', JSON.stringify(data.user));
      onAuth(data.user);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };
  const upd = (k, v) => setForm(f => ({ ...f, [k]: v }));

  return (
    <main className="auth-page">
      <section className="auth-hero">
        <div className="brand-mark"><Briefcase size={28} /></div>
        <h1>Projectopia</h1>
        <p>Professional project, team, and task management for verified employees and interns.</p>
        <div className="rule-box"><Shield size={16} /> Access restricted to authorized personnel only.</div>
      </section>
      <section className="auth-card">
        <div className="tabs">
          <button type="button" className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')}>Sign In</button>
          <button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => setMode('signup')}>Sign Up</button>
        </div>
        <form onSubmit={submit}>
          {mode === 'signup' && <input placeholder="Full name" value={form.name} onChange={e => upd('name', e.target.value)} required />}
          <input placeholder="Work email" type="email" value={form.email} onChange={e => upd('email', e.target.value)} required />
          <input placeholder="Password" type="password" value={form.password} onChange={e => upd('password', e.target.value)} required />
          {mode === 'signup' && (
            <>
              <select value={form.employmentType} onChange={e => upd('employmentType', e.target.value)}>
                <option>Employee</option><option>Intern</option>
              </select>
              <input placeholder="Employee / Intern ID" value={form.staffId} onChange={e => upd('staffId', e.target.value)} required />
              <input placeholder="Organization access code" value={form.accessCode} onChange={e => upd('accessCode', e.target.value)} required />
              <p className="hint">
                The first account created on a fresh install becomes Admin automatically.
                Everyone after that starts as a Member — an Admin can promote you from the Team page.
              </p>
            </>
          )}
          {error && <p className="error">{error}</p>}
          <button className="primary" disabled={loading}>{loading ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        </form>
      </section>
    </main>
  );
}

/* ─── SHARED COMPONENTS ──────────────────────────────────────── */
function PageHeader({ title, badge }) {
  return (
    <header className="topbar">
      <h1>{title}</h1>
      {badge && <span className="badge">{badge}</span>}
    </header>
  );
}

/* ─── DASHBOARD ──────────────────────────────────────────────── */
function DashboardPage({ dashboard, tasks, user }) {
  const progress = useMemo(() => {
    if (!tasks.length) return 0;
    return Math.round((tasks.filter(t => t.status === 'Done').length / tasks.length) * 100);
  }, [tasks]);

  const stats = [
    { icon: <FolderKanban size={18} />, label: 'Total Tasks', value: dashboard.counts.totalTasks || 0 },
    { icon: <Clock size={18} />, label: 'In Progress', value: dashboard.counts.inProgress || 0 },
    { icon: <CheckCircle size={18} />, label: 'Completed', value: dashboard.counts.done || 0 },
    { icon: <AlertCircle size={18} />, label: 'Overdue', value: dashboard.counts.overdue || 0 },
  ];

  return (
    <>
      <PageHeader title="Dashboard" badge={user.role} />
      <div className="stats-grid">
        {stats.map((s, i) => (
          <div className="stat" key={i}>
            <div className="stat-icon">{s.icon}</div>
            <span>{s.label}</span>
            <strong>{s.value}</strong>
          </div>
        ))}
      </div>
      <div className="panel">
        <div className="panel-head">
          <h2>Overall Progress</h2>
          <span style={{ color: '#93c5fd', fontWeight: 600 }}>{progress}%</span>
        </div>
        <div className="progress"><div style={{ width: `${progress}%` }} /></div>
      </div>
      <div className="panel">
        <div className="panel-head"><h2>Recent Tasks</h2><span>{Math.min(tasks.length, 5)} of {tasks.length}</span></div>
        {tasks.length ? (
          <div className="compact-list">
            {tasks.slice(0, 5).map(t => (
              <div key={t.id}>
                <strong>{t.title}</strong>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <span className={statusChip(t.status)}>{t.status}</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>{t.project_name || '—'}</span>
                </div>
              </div>
            ))}
          </div>
        ) : <p className="empty-text">No tasks yet.</p>}
      </div>
    </>
  );
}

/* ─── PROJECTS ───────────────────────────────────────────────── */
function ProjectsPage({ projects, isAdmin, deleteProject, onSelect }) {
  return (
    <>
      <PageHeader title="Projects" />
      <div className="panel">
        <div className="panel-head"><h2>All Projects</h2><span>{projects.length} projects</span></div>
        {projects.length ? (
          <div className="cards">
            {projects.map(p => (
              <article className="card" key={p.id} onClick={() => onSelect(p)} style={{ cursor: 'pointer' }}>
                <h3>{p.name}</h3>
                <p>{p.description || 'No description provided.'}</p>
                <div className="meta">
                  <span className={statusChip(p.status)}>{p.status}</span>
                  {p.deadline && <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>{p.deadline}</span>}
                </div>
                {isAdmin && (
                  <button className="danger" onClick={e => { e.stopPropagation(); deleteProject(p.id); }}>Delete</button>
                )}
              </article>
            ))}
          </div>
        ) : <p className="empty-text">No projects have been created yet.</p>}
      </div>
    </>
  );
}

/* ─── PROJECT DETAIL ─────────────────────────────────────────── */
function ProjectDetailPage({ project, tasks, onBack, isAdmin, onStatusChange }) {
  const projectTasks = tasks.filter(t => t.project_id === project.id);
  return (
    <>
      <PageHeader title={project.name} badge={project.status} />
      <button className="back-btn" onClick={onBack}><ChevronLeft size={15} /> Back to Projects</button>
      <div className="panel">
        <div className="panel-head"><h2>Project Info</h2></div>
        <div className="compact-list">
          <div>
            <strong>Status</strong>
            {isAdmin ? (
              <select value={project.status} onChange={e => onStatusChange(project.id, e.target.value)}>
                <option>Active</option><option>Completed</option><option>On Hold</option>
              </select>
            ) : <span className={statusChip(project.status)}>{project.status}</span>}
          </div>
          <div><strong>Deadline</strong><span>{project.deadline || 'No deadline set'}</span></div>
        </div>
      </div>
      <div className="panel">
        <div className="panel-head"><h2>Tasks</h2><span>{projectTasks.length} tasks</span></div>
        {projectTasks.length ? (
          <div className="compact-list">
            {projectTasks.map(t => (
              <div key={t.id}>
                <strong>{t.title}</strong>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <span className={statusChip(t.status)}>{t.status}</span>
                  <span className={priorityChip(t.priority)}>{t.priority}</span>
                  <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>{t.assignee_name || 'Unassigned'}</span>
                </div>
              </div>
            ))}
          </div>
        ) : <p className="empty-text">No tasks assigned to this project yet.</p>}
      </div>
    </>
  );
}

/* ─── TASKS ──────────────────────────────────────────────────── */
function TasksPage({ tasks, isAdmin, updateTaskStatus, deleteTask, user }) {
  return (
    <>
      <PageHeader title="Tasks" />
      <div className="panel">
        <div className="panel-head"><h2>All Tasks</h2><span>{tasks.length} tasks</span></div>
        {tasks.length ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Task</th><th>Project</th><th>Assigned To</th>
                  <th>Status</th><th>Priority</th><th>Due Date</th>
                  {isAdmin && <th>Action</th>}
                </tr>
              </thead>
              <tbody>
                {tasks.map(t => (
                  <tr key={t.id}>
                    <td><strong>{t.title}</strong><small>{t.description}</small></td>
                    <td>{t.project_name}</td>
                    <td>
                      {t.assignee_name ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ width: '26px', height: '26px', borderRadius: '7px', background: 'linear-gradient(135deg,#3b82f6,#6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: '700', color: '#fff', flexShrink: 0 }}>
                            {initials(t.assignee_name)}
                          </span>
                          {t.assignee_name}
                        </div>
                      ) : <span style={{ color: 'var(--text-3)' }}>Unassigned</span>}
                    </td>
                    <td>
                      {isAdmin || t.assigned_to === user?.id ? (
                        <select value={t.status} onChange={e => updateTaskStatus(t, e.target.value)}>
                          {statuses.map(s => <option key={s}>{s}</option>)}
                        </select>
                      ) : <span className={statusChip(t.status)}>{t.status}</span>}
                    </td>
                    <td><span className={priorityChip(t.priority)}>{t.priority}</span></td>
                    <td style={{ color: 'var(--text-2)', fontSize: '13px' }}>{t.due_date || '—'}</td>
                    {isAdmin && <td><button className="danger" onClick={() => deleteTask(t.id)}>Delete</button></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="empty-text">No tasks have been created yet.</p>}
      </div>
    </>
  );
}

/* ─── MULTI SELECT ───────────────────────────────────────────── */
function MultiSelectDropdown({ users, selectedIds, onToggle }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);
  const selected = users.filter(u => (selectedIds || []).map(String).includes(String(u.id)));
  const filtered = users.filter(u =>
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.role.toLowerCase().includes(search.toLowerCase()) ||
    (u.employment_type || '').toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    const h = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <div onClick={() => setOpen(o => !o)} style={{
        width: '100%', minHeight: '40px', border: `1px solid ${open ? 'var(--accent)' : 'var(--border)'}`,
        borderRadius: 'var(--radius-sm)', padding: '5px 32px 5px 10px', cursor: 'pointer',
        background: 'var(--bg-3)', display: 'flex', flexWrap: 'wrap', gap: '5px', alignItems: 'center',
        position: 'relative', boxSizing: 'border-box',
        boxShadow: open ? '0 0 0 3px var(--accent-glow)' : 'none', transition: 'all 0.15s'
      }}>
        {selected.length === 0
          ? <span style={{ fontSize: '14px', color: 'var(--text-3)' }}>Select members…</span>
          : selected.map(u => (
            <span key={u.id} style={{
              display: 'inline-flex', alignItems: 'center', gap: '4px',
              background: 'rgba(59,130,246,0.12)', color: '#93c5fd',
              borderRadius: '20px', fontSize: '12px', fontWeight: 500,
              padding: '2px 8px 2px 10px', border: '1px solid rgba(59,130,246,0.2)'
            }}>
              {u.name}
              <span onClick={e => { e.stopPropagation(); onToggle(u.id); }}
                style={{ cursor: 'pointer', fontSize: '14px', lineHeight: 1, marginLeft: '2px', opacity: 0.7 }}>×</span>
            </span>
          ))
        }
        <span style={{ position: 'absolute', right: '10px', top: '50%', transform: `translateY(-50%) rotate(${open ? 180 : 0}deg)`, transition: 'transform 0.2s', color: 'var(--text-3)', fontSize: '11px', pointerEvents: 'none' }}>▼</span>
      </div>
      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 999, background: 'var(--bg-2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', boxShadow: '0 12px 32px rgba(0,0,0,0.4)', overflow: 'hidden' }}>
          <div style={{ padding: '8px', borderBottom: '1px solid var(--border)' }}>
            <input autoFocus placeholder="Search…" value={search} onChange={e => setSearch(e.target.value)} onClick={e => e.stopPropagation()} style={{ width: '100%', background: 'var(--bg-3)', border: '1px solid var(--border)', borderRadius: '7px', padding: '6px 10px', fontSize: '13px', color: 'var(--text)', boxSizing: 'border-box' }} />
          </div>
          <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
            {filtered.length === 0
              ? <p style={{ padding: '14px', fontSize: '13px', color: 'var(--text-3)', textAlign: 'center', margin: 0 }}>No members found</p>
              : filtered.map(u => {
                  const sel = (selectedIds || []).map(String).includes(String(u.id));
                  return (
                    <div key={u.id} onClick={() => onToggle(u.id)} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 12px', cursor: 'pointer', background: sel ? 'rgba(59,130,246,0.08)' : 'transparent', borderBottom: '1px solid var(--border)', transition: 'background 0.1s' }}
                      onMouseEnter={e => { if (!sel) e.currentTarget.style.background = 'var(--bg-3)'; }}
                      onMouseLeave={e => { e.currentTarget.style.background = sel ? 'rgba(59,130,246,0.08)' : 'transparent'; }}>
                      <span style={{ width: '16px', height: '16px', borderRadius: '4px', flexShrink: 0, border: `2px solid ${sel ? 'var(--accent)' : 'var(--text-3)'}`, background: sel ? 'var(--accent)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s' }}>
                        {sel && <span style={{ color: '#fff', fontSize: '10px', fontWeight: 700 }}>✓</span>}
                      </span>
                      <span style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'linear-gradient(135deg,#3b82f6,#6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                        {initials(u.name)}
                      </span>
                      <span style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text)', flex: 1 }}>{u.name}</span>
                      <span style={{ fontSize: '11px', color: 'var(--text-3)', whiteSpace: 'nowrap' }}>{u.role} · {u.employment_type}</span>
                    </div>
                  );
                })
            }
          </div>
          <div style={{ padding: '8px 12px', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '12px', color: 'var(--accent)', fontWeight: 500 }}>{selected.length} selected</span>
            {selected.length > 0 && <button type="button" onClick={e => { e.stopPropagation(); selected.forEach(u => onToggle(u.id)); }} style={{ fontSize: '11px', color: 'var(--danger)', background: 'none', border: 'none', cursor: 'pointer', fontWeight: 500 }}>Clear all</button>}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── SINGLE SELECT ──────────────────────────────────────────── */
function SingleSelectDropdown({ users, selectedId, onSelect }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);
  const selected = selectedId ? users.find(u => String(u.id) === String(selectedId)) : null;
  const all = [{ id: '', name: 'Unassigned', role: '', employment_type: '' }, ...users];
  const filtered = all.filter(u => u.name.toLowerCase().includes(search.toLowerCase()) || u.role.toLowerCase().includes(search.toLowerCase()));

  useEffect(() => {
    const h = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <div onClick={() => setOpen(o => !o)} style={{ width: '100%', minHeight: '40px', border: `1px solid ${open ? 'var(--accent)' : 'var(--border)'}`, borderRadius: 'var(--radius-sm)', padding: '5px 32px 5px 10px', cursor: 'pointer', background: 'var(--bg-3)', display: 'flex', alignItems: 'center', position: 'relative', boxSizing: 'border-box', boxShadow: open ? '0 0 0 3px var(--accent-glow)' : 'none', transition: 'all 0.15s' }}>
        {selected ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ width: '24px', height: '24px', borderRadius: '7px', background: 'linear-gradient(135deg,#3b82f6,#6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '9px', fontWeight: 700, color: '#fff', flexShrink: 0 }}>{initials(selected.name)}</span>
            <span style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text)' }}>{selected.name}</span>
            <span style={{ fontSize: '11px', color: 'var(--text-3)' }}>{selected.role}</span>
          </div>
        ) : <span style={{ fontSize: '14px', color: 'var(--text-3)' }}>Unassigned</span>}
        <span style={{ position: 'absolute', right: '10px', top: '50%', transform: `translateY(-50%) rotate(${open ? 180 : 0}deg)`, transition: 'transform 0.2s', color: 'var(--text-3)', fontSize: '11px', pointerEvents: 'none' }}>▼</span>
      </div>
      {open && (
        <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 999, background: 'var(--bg-2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', boxShadow: '0 12px 32px rgba(0,0,0,0.4)', overflow: 'hidden' }}>
          <div style={{ padding: '8px', borderBottom: '1px solid var(--border)' }}>
            <input autoFocus placeholder="Search members…" value={search} onChange={e => setSearch(e.target.value)} onClick={e => e.stopPropagation()} style={{ width: '100%', background: 'var(--bg-3)', border: '1px solid var(--border)', borderRadius: '7px', padding: '6px 10px', fontSize: '13px', color: 'var(--text)', boxSizing: 'border-box' }} />
          </div>
          <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
            {filtered.map(u => {
              const sel = String(selectedId || '') === String(u.id);
              return (
                <div key={u.id || 'unassigned'} onClick={() => { onSelect(u.id); setOpen(false); setSearch(''); }}
                  style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '9px 12px', cursor: 'pointer', background: sel ? 'rgba(59,130,246,0.08)' : 'transparent', borderBottom: '1px solid var(--border)', transition: 'background 0.1s' }}
                  onMouseEnter={e => { if (!sel) e.currentTarget.style.background = 'var(--bg-3)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = sel ? 'rgba(59,130,246,0.08)' : 'transparent'; }}>
                  <span style={{ width: '16px', height: '16px', borderRadius: '50%', flexShrink: 0, border: `2px solid ${sel ? 'var(--accent)' : 'var(--text-3)'}`, background: sel ? 'var(--accent)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.15s' }}>
                    {sel && <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#fff', display: 'block' }} />}
                  </span>
                  {u.id ? (
                    <>
                      <span style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'linear-gradient(135deg,#3b82f6,#6366f1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '10px', fontWeight: 700, color: '#fff', flexShrink: 0 }}>{initials(u.name)}</span>
                      <span style={{ fontSize: '14px', fontWeight: 500, color: 'var(--text)', flex: 1 }}>{u.name}</span>
                      <span style={{ fontSize: '11px', color: 'var(--text-3)', whiteSpace: 'nowrap' }}>{u.role} · {u.employment_type}</span>
                    </>
                  ) : <span style={{ fontSize: '14px', color: 'var(--text-3)', flex: 1 }}>Unassigned</span>}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── MANAGEMENT ─────────────────────────────────────────────── */
function ManagementPage({ projects, users, tasks, projectForm, setProjectForm, taskForm, setTaskForm, createProject, createTask, updateProject, updateTask }) {
  const [editingProject, setEditingProject] = useState(null);
  const [editingTask, setEditingTask] = useState(null);

  const toggleMember = id => {
    const cur = (projectForm.memberIds || []).map(String);
    const sid = String(id);
    setProjectForm({ ...projectForm, memberIds: cur.includes(sid) ? cur.filter(m => m !== sid) : [...cur, sid] });
  };

  const startEdit = p => {
    setEditingProject(p.id);
    setProjectForm({
      name: p.name,
      description: p.description || '',
      deadline: p.deadline || '',
      status: p.status,
      memberIds: (p.member_ids || []).map(String)
    });
  };
  const cancelEdit = () => {
    setEditingProject(null);
    setProjectForm({ name: '', description: '', deadline: '', status: 'Active', memberIds: [] });
  };

  const startEditTask = t => {
    setEditingTask(t.id);
    setTaskForm({
      title: t.title,
      description: t.description || '',
      projectId: String(t.project_id),
      assignedTo: t.assigned_to ? String(t.assigned_to) : '',
      status: t.status,
      priority: t.priority,
      dueDate: t.due_date || ''
    });
  };
  const cancelEditTask = () => {
    setEditingTask(null);
    setTaskForm({ title: '', description: '', projectId: '', assignedTo: '', status: 'Todo', priority: 'Medium', dueDate: '' });
  };

  return (
    <>
      <PageHeader title="Management" />
      <div className="forms-grid">
        <form className="panel" onSubmit={editingProject ? (e) => updateProject(e, editingProject, cancelEdit) : createProject}>
          <h2>{editingProject ? 'Edit Project' : 'New Project'}</h2>
          <input placeholder="Project name" value={projectForm.name} onChange={e => setProjectForm({ ...projectForm, name: e.target.value })} required />
          <textarea placeholder="Project description" value={projectForm.description} onChange={e => setProjectForm({ ...projectForm, description: e.target.value })} />
          <div className="row">
            <input type="date" value={projectForm.deadline} onChange={e => setProjectForm({ ...projectForm, deadline: e.target.value })} />
            <select value={projectForm.status} onChange={e => setProjectForm({ ...projectForm, status: e.target.value })}>
              <option>Active</option><option>Completed</option><option>On Hold</option>
            </select>
          </div>
          <div>
            <p style={{ marginBottom: '8px', fontSize: '13px', color: 'var(--text-2)', fontWeight: 500 }}>Assign members</p>
            <MultiSelectDropdown users={users} selectedIds={projectForm.memberIds} onToggle={toggleMember} />
          </div>
          <div className="row" style={{ marginTop: '4px' }}>
            <button className="primary">{editingProject ? 'Update Project' : 'Create Project'}</button>
            {editingProject && <button type="button" onClick={cancelEdit} style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '10px', color: 'var(--text-2)', background: 'var(--bg-3)', fontSize: '14px' }}>Cancel</button>}
          </div>
        </form>

        <form className="panel" onSubmit={editingTask ? (e) => updateTask(e, editingTask, cancelEditTask) : createTask}>
          <h2>{editingTask ? 'Edit Task' : 'New Task'}</h2>
          <input placeholder="Task title" value={taskForm.title} onChange={e => setTaskForm({ ...taskForm, title: e.target.value })} required />
          <textarea placeholder="Task description" value={taskForm.description} onChange={e => setTaskForm({ ...taskForm, description: e.target.value })} />
          <select value={taskForm.projectId} onChange={e => setTaskForm({ ...taskForm, projectId: e.target.value })} required>
            <option value="">Select project</option>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <div>
            <p style={{ marginBottom: '8px', fontSize: '13px', color: 'var(--text-2)', fontWeight: 500 }}>Assign to member</p>
            <SingleSelectDropdown users={users} selectedId={taskForm.assignedTo} onSelect={id => setTaskForm({ ...taskForm, assignedTo: id })} />
          </div>
          <div className="row" style={{ marginTop: '4px' }}>
            <select value={taskForm.status} onChange={e => setTaskForm({ ...taskForm, status: e.target.value })}>
              {statuses.map(s => <option key={s}>{s}</option>)}
            </select>
            <select value={taskForm.priority} onChange={e => setTaskForm({ ...taskForm, priority: e.target.value })}>
              {priorities.map(p => <option key={p}>{p}</option>)}
            </select>
            <input type="date" value={taskForm.dueDate} onChange={e => setTaskForm({ ...taskForm, dueDate: e.target.value })} />
          </div>
          <div className="row" style={{ marginTop: '4px' }}>
            <button className="primary">{editingTask ? 'Update Task' : 'Create Task'}</button>
            {editingTask && <button type="button" onClick={cancelEditTask} style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '10px', color: 'var(--text-2)', background: 'var(--bg-3)', fontSize: '14px' }}>Cancel</button>}
          </div>
        </form>
      </div>

      <div className="panel">
        <div className="panel-head"><h2>Existing Projects</h2><span>{projects.length} projects</span></div>
        {projects.length ? (
          <div className="compact-list">
            {projects.map(p => (
              <div key={p.id}>
                <div>
                  <strong>{p.name}</strong>
                  <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                    <span className={statusChip(p.status)}>{p.status}</span>
                    {p.deadline && <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>{p.deadline}</span>}
                    <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>{(p.member_ids || []).length} members</span>
                  </div>
                </div>
                <button type="button" onClick={() => startEdit(p)} style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '6px 14px', color: 'var(--text-2)', background: 'var(--bg-4)', fontSize: '13px', cursor: 'pointer', transition: 'all 0.15s' }}>Edit</button>
              </div>
            ))}
          </div>
        ) : <p className="empty-text">No projects yet.</p>}
      </div>

      <div className="panel">
        <div className="panel-head"><h2>Existing Tasks</h2><span>{tasks.length} tasks</span></div>
        {tasks.length ? (
          <div className="compact-list">
            {tasks.map(t => (
              <div key={t.id}>
                <div>
                  <strong>{t.title}</strong>
                  <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
                    <span className={statusChip(t.status)}>{t.status}</span>
                    <span className={priorityChip(t.priority)}>{t.priority}</span>
                    <span style={{ fontSize: '12px', color: 'var(--text-3)' }}>{t.project_name} · {t.assignee_name || 'Unassigned'}</span>
                  </div>
                </div>
                <button type="button" onClick={() => startEditTask(t)} style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '6px 14px', color: 'var(--text-2)', background: 'var(--bg-4)', fontSize: '13px', cursor: 'pointer', transition: 'all 0.15s' }}>Edit</button>
              </div>
            ))}
          </div>
        ) : <p className="empty-text">No tasks yet.</p>}
      </div>
    </>
  );
}

/* ─── TEAM ───────────────────────────────────────────────────── */
function TeamPage({ users, isAdmin, currentUserId, onChangeRole }) {
  return (
    <>
      <PageHeader title="Team" />
      <div className="panel">
        <div className="panel-head"><h2>Authorized Personnel</h2><span>{users.length} members</span></div>
        {users.length ? (
          <div className="cards">
            {users.map(u => (
              <div className="team-card" key={u.id}>
                <div className="team-avatar">{initials(u.name)}</div>
                <div className="team-info">
                  <h3>{u.name}</h3>
                  <p>{u.email}</p>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span className={u.role === 'Admin' ? 'chip chip-purple' : 'chip chip-blue'}>{u.role}</span>
                    <span className="chip chip-gray">{u.employment_type}</span>
                    {isAdmin && u.id !== currentUserId && (
                      <button
                        type="button"
                        onClick={() => onChangeRole(u.id, u.role === 'Admin' ? 'Member' : 'Admin')}
                        style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: '4px 10px', fontSize: '12px', color: 'var(--text-2)', background: 'var(--bg-3)', cursor: 'pointer' }}
                      >
                        {u.role === 'Admin' ? 'Demote to Member' : 'Promote to Admin'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : <p className="empty-text">No team members yet.</p>}
      </div>
    </>
  );
}

/* ─── APP ROOT ───────────────────────────────────────────────── */
function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('projectopia_user') || 'null'));
  const [activePage, setActivePage] = useState('dashboard');
  const [dashboard, setDashboard] = useState({ counts: {}, tasks: [] });
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [message, setMessage] = useState('');
  const [selectedProject, setSelectedProject] = useState(null);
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
    setUser(null); setActivePage('dashboard');
  };

  useEffect(() => { loadAll().catch(() => logout()); }, [user?.id]);

  const createProject = async e => {
    e.preventDefault(); setMessage('');
    await request('/projects', { method: 'POST', body: JSON.stringify(projectForm) });
    setProjectForm({ name: '', description: '', deadline: '', status: 'Active', memberIds: [] });
    setMessage('Project created successfully.'); setActivePage('projects'); loadAll();
  };
  const updateProject = async (e, id, onDone) => {
    e.preventDefault(); setMessage('');
    await request(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(projectForm) });
    setProjectForm({ name: '', description: '', deadline: '', status: 'Active', memberIds: [] });
    setMessage('Project updated.'); onDone(); loadAll();
  };
  const updateProjectStatus = async (id, status) => {
    const project = projects.find(p => p.id === id);
    await request(`/projects/${id}`, { method: 'PUT', body: JSON.stringify({ ...project, status, memberIds: [] }) });
    setSelectedProject(prev => ({ ...prev, status })); loadAll();
  };
  const createTask = async e => {
    e.preventDefault(); setMessage('');
    await request('/tasks', { method: 'POST', body: JSON.stringify(taskForm) });
    setTaskForm({ title: '', description: '', projectId: '', assignedTo: '', status: 'Todo', priority: 'Medium', dueDate: '' });
    setMessage('Task created successfully.'); setActivePage('tasks'); loadAll();
  };
  const updateTaskStatus = async (task, status) => {
    const body = isAdmin
      ? { ...task, projectId: task.project_id, assignedTo: task.assigned_to, dueDate: task.due_date, status }
      : { status };
    await request(`/tasks/${task.id}`, { method: 'PUT', body: JSON.stringify(body) });
    loadAll();
  };
  const updateTask = async (e, id, onDone) => {
    e.preventDefault(); setMessage('');
    await request(`/tasks/${id}`, { method: 'PUT', body: JSON.stringify(taskForm) });
    setTaskForm({ title: '', description: '', projectId: '', assignedTo: '', status: 'Todo', priority: 'Medium', dueDate: '' });
    setMessage('Task updated.'); onDone(); loadAll();
  };
  const deleteTask = async id => { await request(`/tasks/${id}`, { method: 'DELETE' }); loadAll(); };
  const deleteProject = async id => { await request(`/projects/${id}`, { method: 'DELETE' }); loadAll(); };
  const changeRole = async (id, role) => { await request(`/users/${id}/role`, { method: 'PUT', body: JSON.stringify({ role }) }); loadAll(); };

  if (!user) return <AuthScreen onAuth={setUser} />;

  const navItems = [
    ['dashboard', 'Dashboard'],
    ['projects', 'Projects'],
    ['tasks', 'Tasks'],
    ['team', 'Team'],
    ...(isAdmin ? [['management', 'Management']] : [])
  ];

  const renderPage = () => {
    if (activePage === 'projects') {
      if (selectedProject) return <ProjectDetailPage project={selectedProject} tasks={tasks} onBack={() => setSelectedProject(null)} isAdmin={isAdmin} onStatusChange={updateProjectStatus} />;
      return <ProjectsPage projects={projects} isAdmin={isAdmin} deleteProject={deleteProject} onSelect={setSelectedProject} />;
    }
    if (activePage === 'tasks') return <TasksPage tasks={tasks} isAdmin={isAdmin} updateTaskStatus={updateTaskStatus} deleteTask={deleteTask} user={user} />;
    if (activePage === 'team') return <TeamPage users={users} isAdmin={isAdmin} currentUserId={user.id} onChangeRole={changeRole} />;
    if (activePage === 'management' && isAdmin)
      return <ManagementPage projects={projects} users={users} tasks={tasks} projectForm={projectForm} setProjectForm={setProjectForm} taskForm={taskForm} setTaskForm={setTaskForm} createProject={createProject} createTask={createTask} updateProject={updateProject} updateTask={updateTask} />;
    return <DashboardPage dashboard={dashboard} tasks={tasks} user={user} />;
  };

  return (
    <main className="app-shell">
      <aside>
        <div className="side-brand">
          <Briefcase size={20} />
          <h2>Projectopia</h2>
        </div>
        <nav>
          {navItems.map(([key, label]) => (
            <button key={key} type="button" className={activePage === key ? 'active' : ''}
              onClick={() => { setActivePage(key); setMessage(''); setSelectedProject(null); }}>
              {label}
              {activePage === key && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="profile">
          <div className="profile-info">
            <div className="avatar">{initials(user.name)}</div>
            <div><strong>{user.name}</strong><span>{user.role} · {user.employment_type}</span></div>
          </div>
          <button className="logout-btn" onClick={logout}><LogOut size={14} /> Sign out</button>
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