import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Briefcase, CheckCircle, Clock, FolderKanban, LogOut, Shield, Users } from 'lucide-react';
import './styles.css';

const API = import.meta.env.VITE_API_URL || 'https://task-team-manager-production-97cb.up.railway.app/api';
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

function PageHeader({ title, badge }) {
  return (
    <header className="topbar">
      <div><h1>{title}</h1></div>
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
      <PageHeader title="Dashboard" badge={user.role} />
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

function ProjectsPage({ projects, isAdmin, deleteProject, onSelect }) {
  return (
    <>
      <PageHeader title="Projects" />
      <section className="panel">
        <div className="panel-head"><h2>Project records</h2><span>{projects.length} records</span></div>
        {projects.length ? (
          <div className="cards">
            {projects.map(p => (
              <article className="card" key={p.id} onClick={() => onSelect(p)} style={{ cursor: 'pointer' }}>
                <h3>{p.name}</h3>
                <p>{p.description || 'No description added.'}</p>
                <div className="meta"><span>{p.status}</span><span>{p.deadline || 'No deadline'}</span></div>
                {isAdmin && (
                  <button className="danger" onClick={(e) => { e.stopPropagation(); deleteProject(p.id); }}>Delete</button>
                )}
              </article>
            ))}
          </div>
        ) : <p className="empty-text">No projects have been created yet.</p>}
      </section>
    </>
  );
}

function ProjectDetailPage({ project, tasks, onBack, isAdmin, onStatusChange }) {
  const projectTasks = tasks.filter(t => t.project_id === project.id);
  return (
    <>
      <PageHeader title={project.name} badge={project.status} />
      <button onClick={onBack} style={{ marginBottom: '1rem', cursor: 'pointer' }}>← Back to Projects</button>
      <section className="panel">
        <div className="panel-head"><h2>Project Info</h2></div>
        <div className="compact-list">
          <div>
            <strong>Status</strong>
            {isAdmin ? (
              <select value={project.status} onChange={e => onStatusChange(project.id, e.target.value)}>
                <option>Active</option>
                <option>Completed</option>
                <option>On Hold</option>
              </select>
            ) : (
              <span>{project.status}</span>
            )}
          </div>
          <div><strong>Deadline</strong><span>{project.deadline || 'No deadline set'}</span></div>
        </div>
      </section>
      <section className="panel">
        <div className="panel-head"><h2>Tasks in this project</h2><span>{projectTasks.length} tasks</span></div>
        {projectTasks.length ? (
          <div className="compact-list">
            {projectTasks.map(t => (
              <div key={t.id}>
                <strong>{t.title}</strong>
                <span>{t.status} · {t.priority} · {t.assignee_name || 'Unassigned'}</span>
              </div>
            ))}
          </div>
        ) : <p className="empty-text">No tasks assigned to this project yet.</p>}
      </section>
    </>
  );
}

function TasksPage({ tasks, isAdmin, updateTaskStatus, deleteTask, user }) {
  return (
    <>
      <PageHeader title="Tasks" />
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
                    <td>
                      {isAdmin || t.assigned_to === user?.id ? (
                        <select value={t.status} onChange={e => updateTaskStatus(t, e.target.value)}>
                          {statuses.map(s => <option key={s}>{s}</option>)}
                        </select>
                      ) : (
                        <span>{t.status}</span>
                      )}
                    </td>
                    <td>{t.priority}</td>
                    <td>{t.due_date || 'No date'}</td>
                    <td>{isAdmin ? <button className="danger" onClick={() => deleteTask(t.id)}>Delete</button> : <span>—</span>}</td>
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

// ── Multi-select dropdown — assign multiple members to a project ──────────────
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
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      {/* Trigger box */}
      <div
        onClick={() => setOpen(o => !o)}
        style={{
          width: '100%', minHeight: '38px', border: `1px solid ${open ? '#4f46e5' : '#e2e8f0'}`,
          borderRadius: '6px', padding: '4px 34px 4px 8px', cursor: 'pointer',
          background: '#fff', display: 'flex', flexWrap: 'wrap', gap: '4px',
          alignItems: 'center', position: 'relative', boxSizing: 'border-box',
          boxShadow: open ? '0 0 0 3px rgba(79,70,229,0.1)' : 'none',
          transition: 'border-color 0.15s, box-shadow 0.15s'
        }}
      >
        {selected.length === 0
          ? <span style={{ fontSize: '14px', color: '#94a3b8', padding: '2px 0' }}>Select members…</span>
          : selected.map(u => (
              <span key={u.id} style={{
                display: 'inline-flex', alignItems: 'center', gap: '3px',
                background: '#eef2ff', color: '#3730a3',
                borderRadius: '20px', fontSize: '12px', fontWeight: 500,
                padding: '2px 6px 2px 10px', border: '1px solid #c7d2fe'
              }}>
                {u.name}
                <span
                  onClick={e => { e.stopPropagation(); onToggle(u.id); }}
                  style={{ cursor: 'pointer', fontSize: '15px', lineHeight: 1, color: '#6366f1', fontWeight: 700, padding: '0 2px' }}
                >×</span>
              </span>
            ))
        }
        <span style={{
          position: 'absolute', right: '10px', top: '50%',
          transform: `translateY(-50%) rotate(${open ? 180 : 0}deg)`,
          transition: 'transform 0.2s', color: '#94a3b8', fontSize: '11px', pointerEvents: 'none'
        }}>▼</span>
      </div>

      {/* Dropdown panel */}
      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 999,
          background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.12)', overflow: 'hidden'
        }}>
          {/* Search input */}
          <div style={{ padding: '8px', borderBottom: '1px solid #f1f5f9' }}>
            <input
              autoFocus
              placeholder="Search by name or role…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              onClick={e => e.stopPropagation()}
              style={{
                width: '100%', border: '1px solid #e2e8f0', borderRadius: '6px',
                padding: '6px 10px', fontSize: '13px', boxSizing: 'border-box', outline: 'none'
              }}
            />
          </div>

          {/* Options */}
          <div style={{ maxHeight: '210px', overflowY: 'auto' }}>
            {filtered.length === 0
              ? <p style={{ padding: '14px', fontSize: '13px', color: '#94a3b8', textAlign: 'center', margin: 0 }}>No members found</p>
              : filtered.map(u => {
                  const isSelected = (selectedIds || []).map(String).includes(String(u.id));
                  return (
                    <div
                      key={u.id}
                      onClick={() => onToggle(u.id)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '10px',
                        padding: '9px 12px', cursor: 'pointer',
                        background: isSelected ? '#f5f3ff' : 'transparent',
                        borderBottom: '1px solid #f8fafc', transition: 'background 0.1s'
                      }}
                      onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = '#f8fafc'; }}
                      onMouseLeave={e => { e.currentTarget.style.background = isSelected ? '#f5f3ff' : 'transparent'; }}
                    >
                      {/* Custom checkbox */}
                      <span style={{
                        width: '16px', height: '16px', borderRadius: '4px', flexShrink: 0,
                        border: `2px solid ${isSelected ? '#4f46e5' : '#cbd5e1'}`,
                        background: isSelected ? '#4f46e5' : '#fff',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        transition: 'all 0.15s'
                      }}>
                        {isSelected && <span style={{ color: '#fff', fontSize: '10px', fontWeight: 700, lineHeight: 1 }}>✓</span>}
                      </span>

                      {/* Avatar initials */}
                      <span style={{
                        width: '28px', height: '28px', borderRadius: '50%', flexShrink: 0,
                        background: '#eef2ff', color: '#4f46e5',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '11px', fontWeight: 700
                      }}>
                        {u.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                      </span>

                      <span style={{ fontSize: '14px', fontWeight: 500, color: '#1e293b', flex: 1 }}>{u.name}</span>
                      <span style={{ fontSize: '11px', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                        {u.role} · {u.employment_type}
                      </span>
                    </div>
                  );
                })
            }
          </div>

          {/* Footer */}
          <div style={{
            padding: '8px 12px', borderTop: '1px solid #f1f5f9',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between'
          }}>
            <span style={{ fontSize: '12px', color: '#6366f1', fontWeight: 500 }}>
              {selected.length > 0 ? `${selected.length} member${selected.length > 1 ? 's' : ''} selected` : 'No members selected'}
            </span>
            {selected.length > 0 && (
              <button
                type="button"
                onClick={e => { e.stopPropagation(); selected.forEach(u => onToggle(u.id)); }}
                style={{
                  fontSize: '11px', color: '#ef4444', background: 'none',
                  border: 'none', cursor: 'pointer', padding: '2px 4px', fontWeight: 500
                }}
              >Clear all</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Single-select dropdown — assign one member to a task ────────────────────
function SingleSelectDropdown({ users, selectedId, onSelect }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const ref = useRef(null);

  const selected = selectedId ? users.find(u => String(u.id) === String(selectedId)) : null;
  const filtered = [{ id: '', name: 'Unassigned', role: '', employment_type: '' }, ...users].filter(u =>
    u.name.toLowerCase().includes(search.toLowerCase()) ||
    u.role.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      {/* Trigger */}
      <div
        onClick={() => setOpen(o => !o)}
        style={{
          width: '100%', minHeight: '38px', border: `1px solid ${open ? '#4f46e5' : '#e2e8f0'}`,
          borderRadius: '6px', padding: '4px 34px 4px 10px', cursor: 'pointer',
          background: '#fff', display: 'flex', alignItems: 'center',
          position: 'relative', boxSizing: 'border-box',
          boxShadow: open ? '0 0 0 3px rgba(79,70,229,0.1)' : 'none',
          transition: 'border-color 0.15s, box-shadow 0.15s'
        }}
      >
        {selected ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{
              width: '24px', height: '24px', borderRadius: '50%', flexShrink: 0,
              background: '#eef2ff', color: '#4f46e5',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '10px', fontWeight: 700
            }}>
              {selected.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
            </span>
            <span style={{ fontSize: '14px', fontWeight: 500, color: '#1e293b' }}>{selected.name}</span>
            <span style={{ fontSize: '11px', color: '#94a3b8' }}>{selected.role} · {selected.employment_type}</span>
          </div>
        ) : (
          <span style={{ fontSize: '14px', color: '#94a3b8' }}>Unassigned</span>
        )}
        <span style={{
          position: 'absolute', right: '10px', top: '50%',
          transform: `translateY(-50%) rotate(${open ? 180 : 0}deg)`,
          transition: 'transform 0.2s', color: '#94a3b8', fontSize: '11px', pointerEvents: 'none'
        }}>▼</span>
      </div>

      {/* Dropdown panel */}
      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 999,
          background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px',
          boxShadow: '0 8px 24px rgba(0,0,0,0.12)', overflow: 'hidden'
        }}>
          <div style={{ padding: '8px', borderBottom: '1px solid #f1f5f9' }}>
            <input
              autoFocus
              placeholder="Search members…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              onClick={e => e.stopPropagation()}
              style={{
                width: '100%', border: '1px solid #e2e8f0', borderRadius: '6px',
                padding: '6px 10px', fontSize: '13px', boxSizing: 'border-box', outline: 'none'
              }}
            />
          </div>
          <div style={{ maxHeight: '210px', overflowY: 'auto' }}>
            {filtered.length === 0
              ? <p style={{ padding: '14px', fontSize: '13px', color: '#94a3b8', textAlign: 'center', margin: 0 }}>No members found</p>
              : filtered.map(u => {
                  const isSelected = String(selectedId || '') === String(u.id);
                  return (
                    <div
                      key={u.id || 'unassigned'}
                      onClick={() => { onSelect(u.id); setOpen(false); setSearch(''); }}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '10px',
                        padding: '9px 12px', cursor: 'pointer',
                        background: isSelected ? '#f5f3ff' : 'transparent',
                        borderBottom: '1px solid #f8fafc', transition: 'background 0.1s'
                      }}
                      onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = '#f8fafc'; }}
                      onMouseLeave={e => { e.currentTarget.style.background = isSelected ? '#f5f3ff' : 'transparent'; }}
                    >
                      {/* Radio dot */}
                      <span style={{
                        width: '16px', height: '16px', borderRadius: '50%', flexShrink: 0,
                        border: `2px solid ${isSelected ? '#4f46e5' : '#cbd5e1'}`,
                        background: isSelected ? '#4f46e5' : '#fff',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        transition: 'all 0.15s'
                      }}>
                        {isSelected && <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#fff', display: 'block' }} />}
                      </span>

                      {u.id ? (
                        <>
                          <span style={{
                            width: '28px', height: '28px', borderRadius: '50%', flexShrink: 0,
                            background: '#eef2ff', color: '#4f46e5',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: '11px', fontWeight: 700
                          }}>
                            {u.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                          </span>
                          <span style={{ fontSize: '14px', fontWeight: 500, color: '#1e293b', flex: 1 }}>{u.name}</span>
                          <span style={{ fontSize: '11px', color: '#94a3b8', whiteSpace: 'nowrap' }}>{u.role} · {u.employment_type}</span>
                        </>
                      ) : (
                        <span style={{ fontSize: '14px', color: '#94a3b8', flex: 1 }}>Unassigned</span>
                      )}
                    </div>
                  );
                })
            }
          </div>
        </div>
      )}
    </div>
  );
}

// ── Management: create project + create task + edit existing ─────────────────
function ManagementPage({ projects, users, projectForm, setProjectForm, taskForm, setTaskForm, createProject, createTask, updateProject }) {
  const [editingProject, setEditingProject] = useState(null);

  const toggleMember = (id) => {
    const current = (projectForm.memberIds || []).map(String);
    const sid = String(id);
    const updated = current.includes(sid) ? current.filter(m => m !== sid) : [...current, sid];
    setProjectForm({ ...projectForm, memberIds: updated });
  };

  const startEdit = (p) => {
    setEditingProject(p.id);
    setProjectForm({ name: p.name, description: p.description || '', deadline: p.deadline || '', status: p.status, memberIds: [] });
  };

  const cancelEdit = () => {
    setEditingProject(null);
    setProjectForm({ name: '', description: '', deadline: '', status: 'Active', memberIds: [] });
  };

  return (
    <>
      <PageHeader title="Management" />
      <section className="forms-grid">

        {/* Create / Edit project */}
        <form className="panel" onSubmit={editingProject ? (e) => updateProject(e, editingProject, cancelEdit) : createProject}>
          <h2>{editingProject ? 'Edit project' : 'Create project'}</h2>

          <input
            placeholder="Project name"
            value={projectForm.name}
            onChange={e => setProjectForm({ ...projectForm, name: e.target.value })}
            required
          />

          <textarea
            placeholder="Project description"
            value={projectForm.description}
            onChange={e => setProjectForm({ ...projectForm, description: e.target.value })}
          />

          <div className="row">
            <input
              type="date"
              value={projectForm.deadline}
              onChange={e => setProjectForm({ ...projectForm, deadline: e.target.value })}
            />
            <select
              value={projectForm.status}
              onChange={e => setProjectForm({ ...projectForm, status: e.target.value })}
            >
              <option>Active</option>
              <option>Completed</option>
              <option>On Hold</option>
            </select>
          </div>

          <div>
            <p style={{ marginBottom: '0.4rem', fontWeight: 600, fontSize: '0.85rem' }}>
              Assign members to project
            </p>
            <MultiSelectDropdown
              users={users}
              selectedIds={projectForm.memberIds}
              onToggle={toggleMember}
            />
          </div>

          <div className="row" style={{ marginTop: '0.5rem' }}>
            <button className="primary">{editingProject ? 'Update project' : 'Save project'}</button>
            {editingProject && <button type="button" onClick={cancelEdit}>Cancel</button>}
          </div>
        </form>

        {/* Create task */}
        <form className="panel" onSubmit={createTask}>
          <h2>Create and assign task</h2>

          <input
            placeholder="Task title"
            value={taskForm.title}
            onChange={e => setTaskForm({ ...taskForm, title: e.target.value })}
            required
          />

          <textarea
            placeholder="Task description"
            value={taskForm.description}
            onChange={e => setTaskForm({ ...taskForm, description: e.target.value })}
          />

          <select
            value={taskForm.projectId}
            onChange={e => setTaskForm({ ...taskForm, projectId: e.target.value })}
            required
          >
            <option value="">Select project</option>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>

          <div>
            <p style={{ marginBottom: '0.4rem', fontWeight: 600, fontSize: '0.85rem' }}>Assign to member</p>
            <SingleSelectDropdown
              users={users}
              selectedId={taskForm.assignedTo}
              onSelect={(id) => setTaskForm({ ...taskForm, assignedTo: id })}
            />
          </div>

          <div className="row" style={{ marginTop: '0.5rem' }}>
            <select value={taskForm.status} onChange={e => setTaskForm({ ...taskForm, status: e.target.value })}>
              {statuses.map(s => <option key={s}>{s}</option>)}
            </select>
            <select value={taskForm.priority} onChange={e => setTaskForm({ ...taskForm, priority: e.target.value })}>
              {priorities.map(p => <option key={p}>{p}</option>)}
            </select>
            <input
              type="date"
              value={taskForm.dueDate}
              onChange={e => setTaskForm({ ...taskForm, dueDate: e.target.value })}
            />
          </div>

          <button className="primary">Save task</button>
        </form>
      </section>

      {/* Existing projects list with Edit button */}
      <section className="panel">
        <div className="panel-head"><h2>Existing projects</h2><span>{projects.length} projects</span></div>
        {projects.length ? (
          <div className="compact-list">
            {projects.map(p => (
              <div key={p.id}>
                <strong>{p.name}</strong>
                <span>{p.status} · {p.deadline || 'No deadline'}</span>
                <button type="button" onClick={() => startEdit(p)} style={{ marginLeft: '1rem' }}>Edit</button>
              </div>
            ))}
          </div>
        ) : <p className="empty-text">No projects yet.</p>}
      </section>
    </>
  );
}

function TeamPage({ users }) {
  return (
    <>
      <PageHeader title="Team" />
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

  const updateProject = async (e, id, onDone) => {
    e.preventDefault(); setMessage('');
    await request(`/projects/${id}`, { method: 'PUT', body: JSON.stringify(projectForm) });
    setProjectForm({ name: '', description: '', deadline: '', status: 'Active', memberIds: [] });
    setMessage('Project updated successfully.');
    onDone();
    loadAll();
  };

  const updateProjectStatus = async (id, status) => {
    const project = projects.find(p => p.id === id);
    await request(`/projects/${id}`, { method: 'PUT', body: JSON.stringify({ ...project, status, memberIds: [] }) });
    setSelectedProject(prev => ({ ...prev, status }));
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
    const body = isAdmin
      ? { ...task, projectId: task.project_id, assignedTo: task.assigned_to, dueDate: task.due_date, status }
      : { status };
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
    if (activePage === 'projects') {
      if (selectedProject) return <ProjectDetailPage project={selectedProject} tasks={tasks} onBack={() => setSelectedProject(null)} isAdmin={isAdmin} onStatusChange={updateProjectStatus} />;
      return <ProjectsPage projects={projects} isAdmin={isAdmin} deleteProject={deleteProject} onSelect={setSelectedProject} />;
    }
    if (activePage === 'tasks') return <TasksPage tasks={tasks} isAdmin={isAdmin} updateTaskStatus={updateTaskStatus} deleteTask={deleteTask} user={user} />;
    if (activePage === 'team') return <TeamPage users={users} />;
    if (activePage === 'management' && isAdmin) {
      return (
        <ManagementPage
          projects={projects}
          users={users}
          projectForm={projectForm}
          setProjectForm={setProjectForm}
          taskForm={taskForm}
          setTaskForm={setTaskForm}
          createProject={createProject}
          createTask={createTask}
          updateProject={updateProject}
        />
      );
    }
    return <DashboardPage dashboard={dashboard} tasks={tasks} user={user} />;
  };

  return (
    <main className="app-shell">
      <aside>
        <div className="side-brand"><Briefcase /> <h2>Projectopia</h2></div>
        <nav>
          {navItems.map(([key, label]) => (
            <button key={key} type="button" className={activePage === key ? 'active' : ''} onClick={() => { setActivePage(key); setMessage(''); setSelectedProject(null); }}>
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
