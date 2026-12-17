import React, { useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, AuthContext } from './AuthContext';
import Login from './Login';
import Register from './Register';
import Dashboard from './Dashboard';
import ImportScan from './ImportScan';
import Vulnerabilities from './Vulnerabilities';
import Reports from './Reports';
import Assets from './Assets';
import Scans from './Scans';
import RiskIntelligence from './RiskIntelligence';
import RemediationCenter from './RemediationCenter';
import AuditTimeline from './AuditTimeline';
import Sidebar from './Sidebar';
import WorkspaceSettings from './WorkspaceSettings';
import AcceptInvitation from './AcceptInvitation';
import { Toaster } from 'react-hot-toast';

const ProtectedRoute = ({ children }) => {
  const { token, loading } = useContext(AuthContext);
  const location = useLocation();
  if (loading) return <div>Loading...</div>;
  return token ? children : <Navigate to="/login" state={{ from: location }} replace />;
};

const DashboardLayout = ({ children }) => {
  return (
    <div className="app-container">
      <Sidebar />
      <div style={{ flex: 1, overflowY: 'auto', minHeight: '100vh' }}>
        {children}
      </div>
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <Toaster position="bottom-right" toastOptions={{
        style: {
          background: 'rgba(15, 23, 42, 0.9)',
          color: '#fff',
          border: '1px solid rgba(255,255,255,0.1)',
          backdropFilter: 'blur(10px)',
        }
      }} />
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          
          {/* Protected Routes with Sidebar */}
          <Route 
            path="/dashboard" 
            element={
              <ProtectedRoute>
                <DashboardLayout>
                  <Dashboard />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          <Route path="/assets" element={<ProtectedRoute><DashboardLayout><Assets /></DashboardLayout></ProtectedRoute>} />
          <Route path="/workspace" element={<ProtectedRoute><DashboardLayout><WorkspaceSettings /></DashboardLayout></ProtectedRoute>} />
          <Route path="/accept-invitation" element={<ProtectedRoute><DashboardLayout><AcceptInvitation /></DashboardLayout></ProtectedRoute>} />
          <Route path="/scans" element={<ProtectedRoute><DashboardLayout><Scans /></DashboardLayout></ProtectedRoute>} />
          <Route path="/risk-intelligence" element={<ProtectedRoute><DashboardLayout><RiskIntelligence /></DashboardLayout></ProtectedRoute>} />
          <Route path="/remediation" element={<ProtectedRoute><DashboardLayout><RemediationCenter /></DashboardLayout></ProtectedRoute>} />
          <Route path="/audit" element={<ProtectedRoute><DashboardLayout><AuditTimeline /></DashboardLayout></ProtectedRoute>} />
          <Route 
            path="/vulnerabilities" 
            element={
              <ProtectedRoute>
                <DashboardLayout>
                  <Vulnerabilities />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/reports" 
            element={
              <ProtectedRoute>
                <DashboardLayout>
                  <Reports />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/import" 
            element={
              <ProtectedRoute>
                <DashboardLayout>
                  <ImportScan />
                </DashboardLayout>
              </ProtectedRoute>
            } 
          />
          
          <Route path="*" element={<Navigate to="/dashboard" />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
