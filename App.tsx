
import React, { useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import ScrollToTop from './components/ScrollToTop';
import Home from './pages/Home';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import ForgotPassword from './pages/Auth/ForgotPassword';
import ResetPassword from './pages/Auth/ResetPassword';
import Dashboard from './pages/Dashboard';
import Evaluations from './pages/Evaluations';
import EvaluateProcess from './pages/EvaluateProcess';
import Results from './pages/Results';
import Compare from './pages/Compare';
import Quadrant from './pages/Quadrant';
import About from './pages/About';
import Support from './pages/Support';
// import Demo from './pages/Demo';
import GuidedTour from './pages/GuidedTour';
import PrivacyPolicy from './pages/PrivacyPolicy';
import TermsOfService from './pages/TermsOfService';
import CEO from './pages/CEO';
import Pricing from './pages/Pricing';
import CompanyDiscovery from './pages/Discovery/CompanyDiscovery';
import DomainDiscovery from './pages/Discovery/DomainDiscovery';
import DiscoveryDetail from './pages/Discovery/DiscoveryDetail';
import SystemAdmin from './pages/Admin/SystemAdmin';
import OrgAdminDashboard from './pages/Admin/OrgAdminDashboard';
import DeptAdminDashboard from './pages/Admin/DeptAdminDashboard';
import AgentBuilder from './pages/Admin/AgentBuilder';
import AgentsList from './pages/Admin/AgentsList';
import AgentOrchestration from './pages/Admin/AgentOrchestration';
import StandaloneAgents from './pages/Admin/StandaloneAgents';
import StandaloneAgentBuilder from './pages/Admin/StandaloneAgentBuilder';
import StandaloneMarketplace from './pages/Admin/StandaloneMarketplace';
import AdminConsole from './pages/Admin/AdminConsole';
import OAuthHandler from './pages/Admin/builder/OAuthHandler';
import Playground from './pages/Playground';
import PublicChat from './pages/PublicChat';
import AgentSolutions from './pages/AgentSolutions/AgentSolutions';
import AgentSolutionDetail from './pages/AgentSolutions/AgentSolutionDetail';
import RfpDetail from './pages/RfpDetail';
import Navigation from './components/Navigation';
import { FeatureRoute } from './hooks/usePermissions';

import { CortexProvider } from './context/CortexContext';
import CortexChatModal from './components/Cortex/CortexChatModal';
import GlobalCortexSearch from './components/Cortex/GlobalCortexSearch';
import AskPdfModal from './components/Cortex/AskPdfModal';
import IdleSignOut from './components/session/IdleSignOut';

import { Toaster } from 'react-hot-toast';

const ProtectedRoute = ({ children, isAuthenticated }: { children: React.ReactNode, isAuthenticated: boolean }) => {
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

// Admin pages for specific roles only. The server already refuses other roles (403);
// this keeps them from landing on an empty admin screen. The role comes from the login response.
const RoleRoute = ({ roles, children }: { roles: string[]; children: React.ReactNode }) => {
  let role = '';
  try { role = JSON.parse(sessionStorage.getItem('user') || '{}').role || ''; } catch { /* no stored user */ }
  return roles.includes(role) ? <>{children}</> : <Navigate to="/dashboard" replace />;
};

// After sign-in, return the user to a private preview link they opened while signed
// out (stored by PublicChat). Only internal, relative paths are honoured; otherwise
// null so the /login guard falls back to the dashboard exactly as before.
const getPostLoginRedirect = (): string | null => {
  try {
    const s = sessionStorage.getItem('postLoginRedirect');
    return s && s.startsWith('/') && !s.startsWith('//') ? s : null;
  } catch { return null; }
};

// The footer is hidden ONLY on these full-screen app-shell routes (Admin Console,
// Orchestration). Every other page renders the footer exactly as before.
const FOOTER_HIDDEN_ROUTES = ['/admin/console', '/admin/orchestration', '/playground'];
const FooterGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const hide = FOOTER_HIDDEN_ROUTES.some(p => location.pathname.startsWith(p));
  return hide ? null : <>{children}</>;
};

const App: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(!!sessionStorage.getItem('token'));

  return (
    <CortexProvider>
      <Router>
        <ScrollToTop />
        <Toaster 
          position="top-right"
          containerStyle={{
            top: 80,
            right: 20,
            bottom: 20,
            left: 20,
          }}
          toastOptions={{
            duration: 4000,
            style: {
              background: '#fff',
              color: '#1a1a1a',
              borderRadius: '20px',
              padding: '16px 24px',
              fontSize: '12px',
              fontWeight: '900',
              textTransform: 'uppercase',
              letterSpacing: '0.1em',
              boxShadow: '0 20px 40px rgba(0,0,0,0.08)',
              border: '1px solid rgba(0,0,0,0.05)',
            },
            success: {
              iconTheme: {
                primary: '#a26da8',
                secondary: '#fff',
              },
            },
            error: {
              iconTheme: {
                primary: '#ef4444',
                secondary: '#fff',
              },
            },
          }}
        />
        <div className="min-h-screen flex flex-col">
          <Navigation isAuthenticated={isAuthenticated} setIsAuthenticated={setIsAuthenticated} />
          <main className="flex-grow flex flex-col">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/chat/:slug" element={<PublicChat />} />
              <Route path="/about" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <About />} />
              <Route path="/support" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <Support />} />
{/* <Route path="/demo" element={<Demo />} /> */}
              <Route path="/guided-tour" element={<GuidedTour />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<TermsOfService />} />
              {/* <Route path="/ceo" element={<CEO />} /> */}
              <Route path="/pricing" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <Pricing />} />
              <Route path="/contact" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <Support />} />
              <Route path="/login" element={isAuthenticated ? <Navigate to={getPostLoginRedirect() || "/dashboard"} replace /> : <Login onLogin={() => setIsAuthenticated(true)} />} />
              <Route path="/register" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <Register />} />
              <Route path="/forgot-password" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <ForgotPassword />} />
              <Route path="/reset-password" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <ResetPassword />} />
              <Route path="/reset-password/:token" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <ResetPassword />} />
              
              {/* Authenticated Routes */}
              <Route path="/dashboard" element={<ProtectedRoute isAuthenticated={isAuthenticated}><Dashboard /></ProtectedRoute>} />
              <Route path="/evaluations" element={<ProtectedRoute isAuthenticated={isAuthenticated}><FeatureRoute feature="processEvaluation"><Evaluations /></FeatureRoute></ProtectedRoute>} />
              <Route path="/evaluate" element={<ProtectedRoute isAuthenticated={isAuthenticated}><FeatureRoute feature="processEvaluation"><EvaluateProcess /></FeatureRoute></ProtectedRoute>} />
              <Route path="/results/:id" element={<ProtectedRoute isAuthenticated={isAuthenticated}><Results /></ProtectedRoute>} />
              <Route path="/compare" element={<ProtectedRoute isAuthenticated={isAuthenticated}><Compare /></ProtectedRoute>} />
              <Route path="/quadrant" element={<ProtectedRoute isAuthenticated={isAuthenticated}><Quadrant /></ProtectedRoute>} />
              
              {/* New Discovery Routes */}
              <Route path="/discovery/company" element={<ProtectedRoute isAuthenticated={isAuthenticated}><FeatureRoute feature="company"><CompanyDiscovery /></FeatureRoute></ProtectedRoute>} />
              <Route path="/discovery/domain" element={<ProtectedRoute isAuthenticated={isAuthenticated}><FeatureRoute feature="domain"><DomainDiscovery /></FeatureRoute></ProtectedRoute>} />
              <Route path="/discovery/detail/:id" element={<ProtectedRoute isAuthenticated={isAuthenticated}><DiscoveryDetail /></ProtectedRoute>} />
              <Route path="/playground" element={<ProtectedRoute isAuthenticated={isAuthenticated}><FeatureRoute feature={['agents', 'agentPlayground']}><Playground /></FeatureRoute></ProtectedRoute>} />
              <Route path="/agent-solutions" element={<ProtectedRoute isAuthenticated={isAuthenticated}><FeatureRoute feature={['agents', 'agentSolutions']}><AgentSolutions /></FeatureRoute></ProtectedRoute>} />
              <Route path="/agent-solutions/:agentId" element={<ProtectedRoute isAuthenticated={isAuthenticated}><FeatureRoute feature={['agents', 'agentSolutions']}><AgentSolutionDetail /></FeatureRoute></ProtectedRoute>} />
              <Route path="/rfp/from-usecase/:usecaseId" element={<ProtectedRoute isAuthenticated={isAuthenticated}><RfpDetail /></ProtectedRoute>} />
              
              {/* Admin Routes */}
              {/* Admin Console: platform admins; organization admins see only Token Usage (their own org). */}
              <Route path="/admin/console" element={<ProtectedRoute isAuthenticated={isAuthenticated}><RoleRoute roles={['TENANT_ADMIN', 'SUPER_ADMIN_ROLE']}><AdminConsole /></RoleRoute></ProtectedRoute>} />
              <Route path="/admin/system" element={<ProtectedRoute isAuthenticated={isAuthenticated}><RoleRoute roles={['TENANT_ADMIN']}><SystemAdmin /></RoleRoute></ProtectedRoute>} />
              <Route path="/admin/org" element={<ProtectedRoute isAuthenticated={isAuthenticated}><OrgAdminDashboard /></ProtectedRoute>} />
              <Route path="/admin/dept" element={<ProtectedRoute isAuthenticated={isAuthenticated}><DeptAdminDashboard /></ProtectedRoute>} />
              <Route path="/admin/agent-builder" element={<ProtectedRoute isAuthenticated={isAuthenticated}><AgentBuilder /></ProtectedRoute>} />
              <Route path="/admin/orchestration" element={<ProtectedRoute isAuthenticated={isAuthenticated}><FeatureRoute feature="orchestration"><AgentOrchestration /></FeatureRoute></ProtectedRoute>} />
              <Route path="/admin/standalone" element={<ProtectedRoute isAuthenticated={isAuthenticated}><FeatureRoute feature="agents"><StandaloneAgents /></FeatureRoute></ProtectedRoute>} />
              <Route path="/admin/standalone/marketplace" element={<ProtectedRoute isAuthenticated={isAuthenticated}><FeatureRoute feature="agents"><StandaloneMarketplace /></FeatureRoute></ProtectedRoute>} />
              <Route path="/admin/standalone/builder/:id" element={<ProtectedRoute isAuthenticated={isAuthenticated}><FeatureRoute feature="agents"><StandaloneAgentBuilder /></FeatureRoute></ProtectedRoute>} />
              <Route path="/agents/tools" element={<OAuthHandler />} />
              <Route path="/agents" element={<ProtectedRoute isAuthenticated={isAuthenticated}><FeatureRoute feature="agents"><AgentsList /></FeatureRoute></ProtectedRoute>} />
            </Routes>
          </main>
          
          <FooterGate>
            <footer className="bg-white border-t border-gray-100 py-10">
              <div className="max-w-7xl mx-auto px-8 flex flex-col md:flex-row justify-between items-center gap-6">
                <div className="flex items-center">
                  <div className="flex items-start">
                    <img
                      src="/Avagama.AI_Logo.jpg"
                      alt="Avagama AI"
                      className="h-6 object-contain"
                    />
                  </div>
                </div>
                <p className="text-sm text-gray-400 font-medium">© 2026 Avagama.ai Powered by Avaali. All Rights Reserved.</p>
                <div className="flex gap-8">
                  <Link to="/privacy" className="text-xs font-bold text-gray-400 uppercase tracking-widest hover:text-gray-900 transition-colors">Privacy Policy</Link>
                  <Link to="/terms" className="text-xs font-bold text-gray-400 uppercase tracking-widest hover:text-gray-900 transition-colors">Terms of Service</Link>
                </div>
              </div>
            </footer>
          </FooterGate>
        </div>
        {isAuthenticated && (
          <>
            <CortexChatModal />
            <GlobalCortexSearch />
            <AskPdfModal />
            <IdleSignOut />
          </>
        )}
      </Router>
    </CortexProvider>
  );
};

export default App;
