import React, { useContext, useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Shield, FileText, UploadCloud, LogOut, ShieldAlert, Server, History, BrainCircuit, ClipboardCheck, History as AuditIcon, Users } from 'lucide-react';
import { AuthContext } from './AuthContext';
import axios from 'axios';
import toast from 'react-hot-toast';

const Sidebar = () => {
  const { user, token, logout, switchWorkspace } = useContext(AuthContext);
  const [workspaces, setWorkspaces] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    if (!token) return;
    axios.get('/api/workspaces', { headers: { Authorization: `Bearer ${token}` } })
      .then(response => setWorkspaces(response.data))
      .catch(() => toast.error('Unable to load workspaces.'));
  }, [token]);

  const handleWorkspaceChange = async event => {
    const result = await switchWorkspace(event.target.value);
    if (result.success) {
      toast.success('Workspace switched.');
      navigate('/dashboard');
    } else {
      toast.error(result.message);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <aside className="sidebar">
      {/* Brand */}
      <div className="sidebar-brand">
        <ShieldAlert size={22} style={{ color: '#6366f1', flexShrink: 0 }} />
        <span>VulnTrack</span>
      </div>

      {/* User Info */}
      <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid var(--border-color)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{
            width: '36px', height: '36px', borderRadius: '50%',
            background: 'linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontWeight: 700, fontSize: '0.9rem', flexShrink: 0
          }}>
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div style={{ overflow: 'hidden' }}>
            <div style={{ fontSize: '0.875rem', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.name}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {user?.role}
            </div>
          </div>
        </div>
      </div>

      {workspaces.length > 1 && (
        <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--border-color)' }}>
          <label htmlFor="workspace-switcher" style={{ display: 'block', fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: '0.4rem', textTransform: 'uppercase' }}>Workspace</label>
          <select id="workspace-switcher" className="input-field" value={user?.organization?.id || ''} onChange={handleWorkspaceChange} style={{ marginBottom: 0 }}>
            {workspaces.map(workspace => <option key={workspace.id} value={workspace.id}>{workspace.name} · {workspace.role}</option>)}
          </select>
        </div>
      )}

      {/* Navigation */}
      <nav style={{ padding: '1rem 0', flex: 1 }}>
        <div style={{ padding: '0 1rem 0.5rem', fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.08em', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
          Main Menu
        </div>

        <NavLink to="/dashboard" className={({ isActive }) => `sidebar-link${isActive ? ' active-link' : ''}`}>
          <LayoutDashboard size={18} /> Dashboard
        </NavLink>

        <NavLink to="/assets" className={({ isActive }) => `sidebar-link${isActive ? ' active-link' : ''}`}>
          <Server size={18} /> Assets
        </NavLink>

        <NavLink to="/scans" className={({ isActive }) => `sidebar-link${isActive ? ' active-link' : ''}`}>
          <History size={18} /> Scan History
        </NavLink>

        <NavLink to="/risk-intelligence" className={({ isActive }) => `sidebar-link${isActive ? ' active-link' : ''}`}>
          <BrainCircuit size={18} /> Risk Intelligence
        </NavLink>

        <NavLink to="/remediation" className={({ isActive }) => `sidebar-link${isActive ? ' active-link' : ''}`}>
          <ClipboardCheck size={18} /> Remediation Center
        </NavLink>

        <NavLink to="/audit" className={({ isActive }) => `sidebar-link${isActive ? ' active-link' : ''}`}>
          <AuditIcon size={18} /> Audit Timeline
        </NavLink>

        <NavLink to="/vulnerabilities" className={({ isActive }) => `sidebar-link${isActive ? ' active-link' : ''}`}>
          <Shield size={18} /> Vulnerabilities
        </NavLink>

        <NavLink to="/reports" className={({ isActive }) => `sidebar-link${isActive ? ' active-link' : ''}`}>
          <FileText size={18} /> Reports
        </NavLink>

        <NavLink to="/workspace" className={({ isActive }) => `sidebar-link${isActive ? ' active-link' : ''}`}>
          <Users size={18} /> Workspace & Team
        </NavLink>

        {(['OWNER', 'ADMIN', 'ANALYST'].includes(user?.role)) && (
          <>
            <div style={{ padding: '1rem 1rem 0.5rem', fontSize: '0.7rem', fontWeight: 600, letterSpacing: '0.08em', color: 'var(--text-muted)', textTransform: 'uppercase', marginTop: '0.5rem' }}>
              Admin
            </div>
            <NavLink to="/import" className={({ isActive }) => `sidebar-link${isActive ? ' active-link' : ''}`}>
              <UploadCloud size={18} /> Import Scan
            </NavLink>
          </>
        )}
      </nav>

      {/* Logout */}
      <div style={{ padding: '1rem', borderTop: '1px solid var(--border-color)' }}>
        <button
          onClick={handleLogout}
          style={{
            width: '100%', padding: '0.75rem 1rem',
            background: 'transparent', border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius-sm)', color: 'var(--text-muted)',
            cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.75rem',
            fontFamily: 'var(--font-family)', fontSize: '0.9rem', fontWeight: 500,
            transition: 'all 0.2s ease'
          }}
          onMouseEnter={e => {
            e.currentTarget.style.background = 'var(--danger-bg)';
            e.currentTarget.style.borderColor = 'var(--danger)';
            e.currentTarget.style.color = '#fca5a5';
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = 'transparent';
            e.currentTarget.style.borderColor = 'var(--border-color)';
            e.currentTarget.style.color = 'var(--text-muted)';
          }}
        >
          <LogOut size={16} /> Sign Out
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
