import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { Analytics } from '@vercel/analytics/react';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';
import Sidebar from './components/Sidebar';
import Login from './pages/Login';
import Register from './pages/Register';
import AdminRegister from './pages/AdminRegister';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Landing from './pages/Landing';

import MyTickets from './pages/employee/MyTickets';
import TicketDetail from './pages/employee/TicketDetail';
import MyPerformance from './pages/employee/MyPerformance';
import Leaderboard from './pages/employee/Leaderboard';
import Reminders from './pages/employee/Reminders';
import Chat from './pages/Chat';
import MyProfile from './pages/MyProfile';
import EmployeeDashboard from './pages/employee/Dashboard';
import Dashboard from './pages/admin/Dashboard';
import CreateTicket from './pages/admin/CreateTicket';
import Departments from './pages/admin/Departments';
import Categories from './pages/admin/Categories';
import Employees from './pages/admin/Employees';
import AllTickets from './pages/admin/AllTickets';
import AIReports from './pages/admin/AIReports';
import ActivityLogs from './pages/admin/ActivityLogs';
import DepartmentAnalytics from './pages/admin/DepartmentAnalytics';
import KanbanBoard from './pages/admin/KanbanBoard';
import CannedResponses from './pages/admin/CannedResponses';
import KnowledgeBase from './pages/KnowledgeBase';
import Calendar from './pages/employee/Calendar';
import AIChatbot from './components/AIChatbot';
import CommandPalette from './components/CommandPalette';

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
      <AIChatbot />
      <CommandPalette />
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
            </AppShell>
            <ToastContainer position="top-right" autoClose={3000} />
            <Analytics />
          </BrowserRouter>
        </SocketProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
