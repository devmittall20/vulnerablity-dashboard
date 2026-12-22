import React, { useContext, useEffect, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import { AuthContext } from './AuthContext';
import { Users, UserPlus, Copy, ShieldCheck, Building2, XCircle } from 'lucide-react';

const WorkspaceSettings = () => {
  const { token, user } = useContext(AuthContext);
  const [members, setMembers] = useState([]);
  const [pendingInvitations, setPendingInvitations] = useState([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('MEMBER');
  const [invitation, setInvitation] = useState(null);
  const [loading, setLoading] = useState(false);
  const canInvite = ['OWNER', 'ADMIN'].includes(user?.role);
  const inviteRoles = user?.role === 'OWNER' ? ['ADMIN', 'ANALYST', 'MEMBER'] : ['ANALYST', 'MEMBER'];

  const loadInvitations = async () => {
    if (!canInvite) return;
    try {
      const response = await axios.get('/api/workspaces/invitations', { headers: { Authorization: `Bearer ${token}` } });
      setPendingInvitations(response.data);
    } catch {
      toast.error('Unable to load pending invitations.');
    }
  };

  const revokeInvitation = async invitationId => {
    try {
      await axios.post(`/api/workspaces/invitations/${invitationId}/revoke`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPendingInvitations(items => items.filter(item => item.id !== invitationId));
      toast.success('Invitation revoked.');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to revoke invitation.');
    }
  };

  const loadMembers = async () => {
    try {
      const response = await axios.get('/api/users', { headers: { Authorization: `Bearer ${token}` } });
      setMembers(response.data);
    } catch {
      toast.error('Unable to load workspace members.');
    }
  };

  useEffect(() => { if (token) { loadMembers(); loadInvitations(); } }, [token, user?.role]);

  const createInvitation = async event => {
    event.preventDefault();
    setLoading(true);
    setInvitation(null);
    try {
      const response = await axios.post('/api/workspaces/invitations', { email, role }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setInvitation(response.data);
      await loadInvitations();
      setEmail('');
      toast.success('Invitation created. Share the link securely.');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to create invitation.');
    } finally {
      setLoading(false);
    }
  };

  const inviteUrl = invitation
    ? `${window.location.origin}/accept-invitation?token=${encodeURIComponent(invitation.token)}`
    : '';

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      toast.success('Invitation link copied.');
    } catch {
      toast.error('Clipboard access unavailable. Select and copy the link manually.');
    }
  };

  return (
    <div className="main-content">
      <div style={{ marginBottom: '2rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
          <Building2 size={22} color="var(--primary)" />
          <h1 style={{ fontSize: '1.75rem' }}>Workspace & Team</h1>
        </div>
        <p style={{ color: 'var(--text-muted)' }}>Manage your current organization workspace and its members.</p>
      </div>

      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
          <ShieldCheck size={20} color="var(--primary)" />
          <h2 style={{ fontSize: '1.1rem' }}>{user?.organization?.name || 'Current workspace'}</h2>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
          Your access level is <strong>{user?.role}</strong>. Data in this workspace is separated from other organizations.
        </p>
      </div>

      {canInvite && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
            <UserPlus size={20} color="var(--primary)" />
            <h2 style={{ fontSize: '1.1rem' }}>Invite a teammate</h2>
          </div>
          <form onSubmit={createInvitation}>
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 160px auto', gap: '0.75rem', alignItems: 'end' }}>
              <div>
                <label htmlFor="invite-email">Email address</label>
                <input id="invite-email" className="input-field" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="teammate@example.com" required />
              </div>
              <div>
                <label htmlFor="invite-role">Workspace role</label>
                <select id="invite-role" className="input-field" value={role} onChange={e => setRole(e.target.value)}>
                  {inviteRoles.map(value => <option key={value} value={value}>{value}</option>)}
                </select>
              </div>
              <button className="btn-primary" type="submit" disabled={loading}>{loading ? 'Creating…' : 'Create invite'}</button>
            </div>
          </form>
          {invitation && (
            <div style={{ marginTop: '1rem', padding: '1rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-sm)' }}>
              <p style={{ fontWeight: 600, marginBottom: '0.4rem' }}>Invitation link · expires {new Date(invitation.invitation.expires_at).toLocaleString()}</p>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '0.75rem' }}>
                Share this one-time link only with {invitation.invitation.email}. The recipient must sign in with that email address. No invitation email is sent automatically.
              </p>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input aria-label="Invitation link" className="input-field" value={inviteUrl} readOnly style={{ marginBottom: 0 }} />
                <button type="button" className="btn-primary" onClick={copyInvite}><Copy size={16} /> Copy</button>
              </div>
            </div>
          )}
        </div>
      )}

      {canInvite && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
            <ShieldCheck size={20} color="var(--primary)" />
            <h2 style={{ fontSize: '1.1rem' }}>Pending invitations ({pendingInvitations.length})</h2>
          </div>
          {pendingInvitations.map(item => (
            <div key={item.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', padding: '0.75rem 0', borderBottom: '1px solid var(--border-color)' }}>
              <div>
                <strong>{item.email}</strong>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{item.role} · expires {new Date(item.expires_at).toLocaleString()}</p>
              </div>
              <button type="button" className="btn-secondary" onClick={() => revokeInvitation(item.id)} aria-label={`Revoke invitation for ${item.email}`}>
                <XCircle size={16} /> Revoke
              </button>
            </div>
          ))}
          {!pendingInvitations.length && <p style={{ color: 'var(--text-muted)' }}>No pending invitations.</p>}
        </div>
      )}

      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
          <Users size={20} color="var(--primary)" />
          <h2 style={{ fontSize: '1.1rem' }}>Workspace members ({members.length})</h2>
        </div>
        <div style={{ display: 'grid', gap: '0.75rem' }}>
          {members.map(member => (
            <div key={member.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 0', borderBottom: '1px solid var(--border-color)' }}>
              <span>{member.name}{member.id === user?.id ? ' (You)' : ''}</span>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{member.role}</span>
            </div>
          ))}
          {!members.length && <p style={{ color: 'var(--text-muted)' }}>No members found.</p>}
        </div>
      </div>
    </div>
  );
};

export default WorkspaceSettings;
