import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Loader from './components/Loader';

/**
 * Wraps React.lazy so a stale chunk hash after a new deployment recovers cleanly
 * with a single reload instead of crashing the route transition.
 */
const lazyWithRetry = (importer) =>
  lazy(async () => {
    const key = 'supportx_chunk_retried';
    try {
      const mod = await importer();
      sessionStorage.removeItem(key);
      return mod;
    } catch (err) {
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, '1');
        window.location.reload();
        return new Promise(() => {});
      }
      throw err;
    }
  });

const Landing = lazyWithRetry(() => import('./pages/Landing'));
const Login = lazyWithRetry(() => import('./pages/Login'));
const Register = lazyWithRetry(() => import('./pages/Register'));
const AdminRegister = lazyWithRetry(() => import('./pages/AdminRegister'));
const ForgotPassword = lazyWithRetry(() => import('./pages/ForgotPassword'));
const ResetPassword = lazyWithRetry(() => import('./pages/ResetPassword'));

const MyTickets = lazyWithRetry(() => import('./pages/employee/MyTickets'));
const TicketDetail = lazyWithRetry(() => import('./pages/employee/TicketDetail'));
const MyPerformance = lazyWithRetry(() => import('./pages/employee/MyPerformance'));
const Leaderboard = lazyWithRetry(() => import('./pages/employee/Leaderboard'));
const Reminders = lazyWithRetry(() => import('./pages/employee/Reminders'));
const Chat = lazyWithRetry(() => import('./pages/Chat'));
const MyProfile = lazyWithRetry(() => import('./pages/MyProfile'));
const EmployeeDashboard = lazyWithRetry(() => import('./pages/employee/Dashboard'));
const Calendar = lazyWithRetry(() => import('./pages/employee/Calendar'));

const Dashboard = lazyWithRetry(() => import('./pages/admin/Dashboard'));
const CreateTicket = lazyWithRetry(() => import('./pages/admin/CreateTicket'));
const Departments = lazyWithRetry(() => import('./pages/admin/Departments'));
const Categories = lazyWithRetry(() => import('./pages/admin/Categories'));
const Employees = lazyWithRetry(() => import('./pages/admin/Employees'));
const AllTickets = lazyWithRetry(() => import('./pages/admin/AllTickets'));
const AIReports = lazyWithRetry(() => import('./pages/admin/AIReports'));
const ActivityLogs = lazyWithRetry(() => import('./pages/admin/ActivityLogs'));
const DepartmentAnalytics = lazyWithRetry(() => import('./pages/admin/DepartmentAnalytics'));
const KanbanBoard = lazyWithRetry(() => import('./pages/admin/KanbanBoard'));
const CannedResponses = lazyWithRetry(() => import('./pages/admin/CannedResponses'));
const KnowledgeBase = lazyWithRetry(() => import('./pages/KnowledgeBase'));

const AIChatbot = lazyWithRetry(() => import('./components/AIChatbot'));
const CommandPalette = lazyWithRetry(() => import('./components/CommandPalette'));

const AppShell = ({ children }) => {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return children; // Login/Register/Landing render with no chrome

  return (
    <>
      <Navbar />
      <div className="app-body">
        <Sidebar />
        <main className="app-content" key={location.pathname}>
          {children}
        </main>
      </div>
      <Suspense fallback={null}>
        <AIChatbot />
        <CommandPalette />
      </Suspense>
    </>
  );
};

// "/" is public: visitors see the Landing page, logged-in users see their real home
const RootRoute = () => {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Landing />;
  return user.role === 'admin' ? <Dashboard /> : <EmployeeDashboard />;
};

const DashboardRoute = () => {
  const { user } = useAuth();
  return user?.role === 'admin' ? <Dashboard /> : <EmployeeDashboard />;
};

function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SocketProvider>
          <BrowserRouter>
            <AppShell>
              <Suspense fallback={<Loader />}>
                <Routes>
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Register />} />
                  <Route path="/admin-register" element={<AdminRegister />} />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route path="/" element={<RootRoute />} />

                  <Route
                    path="/tickets"
                    element={
                      <ProtectedRoute>
                        <MyTickets />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/tickets/:id"
                    element={
                      <ProtectedRoute>
                        <TicketDetail />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/performance"
                    element={
                      <ProtectedRoute>
                        <MyPerformance />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/leaderboard"
                    element={
                      <ProtectedRoute>
                        <Leaderboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/reminders"
                    element={
                      <ProtectedRoute>
                        <Reminders />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/chat"
                    element={
                      <ProtectedRoute>
                        <Chat />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/profile"
                    element={
                      <ProtectedRoute>
                        <MyProfile />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/dashboard"
                    element={
                      <ProtectedRoute>
                        <DashboardRoute />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/create-ticket"
                    element={
                      <ProtectedRoute>
                        <CreateTicket />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/departments"
                    element={
                      <ProtectedRoute adminOnly>
                        <Departments />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/categories"
                    element={
                      <ProtectedRoute adminOnly>
                        <Categories />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/employees"
                    element={
                      <ProtectedRoute adminOnly>
                        <Employees />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/all-tickets"
                    element={
                      <ProtectedRoute adminOnly>
                        <AllTickets />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/ai-reports"
                    element={
                      <ProtectedRoute adminOnly>
                        <AIReports />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/activity-logs"
                    element={
                      <ProtectedRoute adminOnly>
                        <ActivityLogs />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/department-analytics"
                    element={
                      <ProtectedRoute adminOnly>
                        <DepartmentAnalytics />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/kanban"
                    element={
                      <ProtectedRoute>
                        <KanbanBoard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/calendar"
                    element={
                      <ProtectedRoute>
                        <Calendar />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/canned-responses"
                    element={
                      <ProtectedRoute adminOnly>
                        <CannedResponses />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/knowledge-base"
                    element={
                      <ProtectedRoute>
                        <KnowledgeBase />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </AppShell>
            <ToastContainer position="top-right" autoClose={3000} />
          </BrowserRouter>
        </SocketProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
