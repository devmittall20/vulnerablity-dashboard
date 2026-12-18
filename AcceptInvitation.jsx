import React, { useContext, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import { AuthContext } from './AuthContext';
import { UserPlus, ShieldCheck } from 'lucide-react';

const AcceptInvitation = () => {
  const { token, switchWorkspace } = useContext(AuthContext);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const invitationToken = params.get('token') || '';

  const accept = async () => {
    if (!invitationToken) {
      toast.error('Invitation token is missing.');
      return;
    }
    setLoading(true);
    try {
      const response = await axios.post('/api/workspaces/invitations/accept', { token: invitationToken }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const switched = await switchWorkspace(response.data.organizationId);
      if (!switched.success) throw new Error(switched.message);
      toast.success('Invitation accepted. You are now in the invited workspace.');
      navigate('/dashboard', { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Unable to accept invitation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="main-content" style={{ maxWidth: '680px', margin: '4rem auto' }}>
      <div className="card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
          <ShieldCheck size={24} color="var(--primary)" />
          <h1 style={{ fontSize: '1.5rem' }}>Join a workspace</h1>
        </div>
        <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem' }}>
          Accept this invitation using the VulnTrack account whose email address received the invite. If you are signed in with another account, sign out first.
        </p>
        <button type="button" className="btn-primary" disabled={loading || !invitationToken} onClick={accept}>
          <UserPlus size={17} /> {loading ? 'Accepting invitation…' : 'Accept invitation'}
        </button>
      </div>
    </div>
  );
};

export default AcceptInvitation;
