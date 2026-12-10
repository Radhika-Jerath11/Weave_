import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AcceptInvitePage } from './pages/AcceptInvitePage';
import { DashboardPage } from './pages/DashboardPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { GraphPage } from './pages/GraphPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { ProfilePage } from './pages/ProfilePage';
import { SignupPage } from './pages/SignupPage';
import { TeamPage } from './pages/TeamPage';

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/landing" element={<LandingPage />} />
          <Route path="/landing.html" element={<Navigate to="/" replace />} />

          <Route path="/login" element={<LoginPage />} />
          <Route path="/login.html" element={<Navigate to="/login" replace />} />

          <Route path="/signup" element={<SignupPage />} />
          <Route
            path="/signup.html"
            element={<Navigate to="/signup" replace />}
          />

          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/analytics" element={<AnalyticsPage />} />
          <Route
            path="/index.html"
            element={<Navigate to="/dashboard" replace />}
          />

          <Route path="/team" element={<TeamPage />} />
          <Route path="/team.html" element={<Navigate to="/team" replace />} />

          <Route path="/profile" element={<ProfilePage />} />
          <Route
            path="/profile.html"
            element={<Navigate to="/profile" replace />}
          />

          <Route path="/graph" element={<GraphPage />} />
          <Route path="/graph.html" element={<GraphPage />} />

          <Route path="/accept-invite" element={<AcceptInvitePage />} />
          <Route path="/accept-invite.html" element={<AcceptInvitePage />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
