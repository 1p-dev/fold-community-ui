import { HashRouter, Routes, Route } from 'react-router-dom';
import { useEffect } from 'react';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Projects } from './pages/Projects';
import { ProjectDetail } from './pages/ProjectDetail';
import { Memories } from './pages/Memories';
import { Search } from './pages/Search';
import { Jobs } from './pages/Jobs';
import { McpTester } from './pages/McpTester';
import { Settings } from './pages/Settings';
import { AdminPanel } from './pages/AdminPanel';
import { Logs } from './pages/Logs';
import { ToastProvider } from './components/Toast';
import { SSEProvider } from './components/SSEProvider';
import { useAuth } from './stores/auth';
import { api } from './lib/api';

function App() {
  const { token, fetchUser } = useAuth();

  // Sync token to api module and resolve both the API-token user (if any) and
  // any browser session cookie. Returning from OAuth login (/?login=success)
  // keeps any stored API token so token-only routes (/projects, /memories)
  // continue working while the browser session is detected separately.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('login') === 'success') {
      params.delete('login');
      const remaining = params.toString();
      const nextUrl = `${window.location.pathname}${remaining ? `?${remaining}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }
    api.setToken(token);
    void fetchUser();
  }, [token, fetchUser]);

  return (
    <ToastProvider>
      <SSEProvider>
        <HashRouter>
          <Routes>
            <Route path="/" element={<Layout />}>
              <Route index element={<Dashboard />} />
              <Route path="search" element={<Search />} />
              <Route path="projects" element={<Projects />} />
              <Route path="projects/:projectId" element={<ProjectDetail />} />
              <Route path="memories" element={<Memories />} />
              <Route path="jobs" element={<Jobs />} />
              <Route path="mcp" element={<McpTester />} />
              <Route path="settings" element={<Settings />} />
              <Route path="admin" element={<AdminPanel />} />
              <Route path="logs" element={<Logs />} />
            </Route>
          </Routes>
        </HashRouter>
      </SSEProvider>
    </ToastProvider>
  );
}

export default App;
