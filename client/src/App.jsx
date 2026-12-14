import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import PublicLayout from './layouts/PublicLayout';
import DashboardLayout from './layouts/DashboardLayout';

// Common pages
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ProfilePage from './pages/ProfilePage';
import NotificationsPage from './pages/NotificationsPage';
import ExploreEventsPage from './pages/ExploreEventsPage';
import EventDetailsPage from './pages/EventDetailsPage';
import ExternalEventsPage from './pages/ExternalEventsPage';

// Student pages
import StudentDashboard from './pages/student/StudentDashboard';
import AIFinderPage from './pages/student/AIFinderPage';
import MyRegistrationsPage from './pages/student/MyRegistrationsPage';

// Organizer pages
import OrganizerDashboard from './pages/organizer/OrganizerDashboard';
import EventFormPage from './pages/organizer/EventFormPage';
import ManageEventsPage from './pages/organizer/ManageEventsPage';
import EventRegistrationsPage from './pages/organizer/EventRegistrationsPage';
import ParticipantsPage from './pages/organizer/ParticipantsPage';
import AnnouncementsPage from './pages/organizer/AnnouncementsPage';

// Admin pages
import AdminDashboard from './pages/admin/AdminDashboard';
import DepartmentManagementPage from './pages/admin/DepartmentManagementPage';
import UserManagementPage from './pages/admin/UserManagementPage';
import AllEventsPage from './pages/admin/AllEventsPage';
import EventApprovalPage from './pages/admin/EventApprovalPage';
import AdminExternalEventsPage from './pages/admin/AdminExternalEventsPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3500,
            style: {
              borderRadius: '12px',
              fontSize: '13px',
              fontWeight: 600,
            },
          }}
        />
        <Routes>
          {/* Public Routes */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/events" element={<ExploreEventsPage />} />
            <Route path="/events/:id" element={<EventDetailsPage />} />
            <Route path="/external-events" element={<ExternalEventsPage />} />
          </Route>

          {/* Shared Authenticated Routes */}
          <Route
            element={
              <ProtectedRoute roles={['student', 'organizer', 'admin']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
          </Route>

          {/* Student Routes */}
          <Route
            element={
              <ProtectedRoute roles={['student']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/student/dashboard" element={<StudentDashboard />} />
            <Route path="/student/ai-finder" element={<AIFinderPage />} />
            <Route path="/student/registrations" element={<MyRegistrationsPage />} />
          </Route>

          {/* Organizer Routes */}
          <Route
            element={
              <ProtectedRoute roles={['organizer', 'admin']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/organizer/dashboard" element={<OrganizerDashboard />} />
            <Route path="/organizer/events/new" element={<EventFormPage />} />
            <Route path="/organizer/events/:id/edit" element={<EventFormPage />} />
            <Route path="/organizer/events" element={<ManageEventsPage />} />
            <Route path="/organizer/registrations" element={<EventRegistrationsPage />} />
            <Route
              path="/organizer/events/:id/registrations"
              element={<EventRegistrationsPage />}
            />
            <Route path="/organizer/participants" element={<ParticipantsPage />} />
            <Route path="/organizer/announcements" element={<AnnouncementsPage />} />
          </Route>

          {/* Admin Routes */}
          <Route
            element={
              <ProtectedRoute roles={['admin']}>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route path="/admin/dashboard" element={<AdminDashboard />} />
            <Route path="/admin/departments" element={<DepartmentManagementPage />} />
            <Route path="/admin/users" element={<UserManagementPage />} />
            <Route path="/admin/events" element={<AllEventsPage />} />
            <Route path="/admin/approvals" element={<EventApprovalPage />} />
            <Route path="/admin/external-events" element={<AdminExternalEventsPage />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
