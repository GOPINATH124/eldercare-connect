import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { ProtectedRoute } from './routes/ProtectedRoute';
import { AppShell } from './components/layout/AppShell';
import { StyleguidePage } from './pages/StyleguidePage';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { NotFound } from './pages/NotFound';
import { MessagesPage } from './pages/MessagesPage';
import { FamilyToday } from './pages/family/FamilyToday';
import { Elders } from './pages/family/Elders';
import { ElderForm } from './pages/family/ElderForm';
import { ElderDetail } from './pages/family/ElderDetail';
import { AgentRun } from './pages/family/AgentRun';
import { CaregiverTasks } from './pages/caregiver/CaregiverTasks';
import { DoctorAppointments } from './pages/doctor/DoctorAppointments';
import { DoctorPatients } from './pages/doctor/DoctorPatients';
import { AdminOverview } from './pages/admin/AdminOverview';
import { AdminUsers } from './pages/admin/AdminUsers';

function HomeRedirect() {
  const { user, loading, roleHome } = useAuth();
  if (loading) {
    return <p style={{ padding: '40px 16px', textAlign: 'center' }}>Loading...</p>;
  }
  return <Navigate to={user ? roleHome(user.role) : '/login'} replace />;
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/styleguide" element={<StyleguidePage />} />

        {/* Family routes */}
        <Route
          path="/family"
          element={
            <ProtectedRoute allowedRoles={['family']}>
              <AppShell>
                <FamilyToday />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/family/elders"
          element={
            <ProtectedRoute allowedRoles={['family', 'admin']}>
              <AppShell>
                <Elders />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/family/elders/new"
          element={
            <ProtectedRoute allowedRoles={['family', 'admin']}>
              <AppShell>
                <ElderForm />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/family/elders/:id"
          element={
            <ProtectedRoute allowedRoles={['family', 'admin']}>
              <AppShell>
                <ElderDetail />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/family/elders/:id/edit"
          element={
            <ProtectedRoute allowedRoles={['family', 'admin']}>
              <AppShell>
                <ElderForm />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/family/elders/:id/care-review/:runId"
          element={
            <ProtectedRoute allowedRoles={['family', 'caregiver', 'doctor', 'admin']}>
              <AppShell>
                <AgentRun />
              </AppShell>
            </ProtectedRoute>
          }
        />

        {/* Caregiver routes */}
        <Route
          path="/caregiver"
          element={
            <ProtectedRoute allowedRoles={['caregiver']}>
              <AppShell>
                <CaregiverTasks />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/caregiver/messages"
          element={
            <ProtectedRoute allowedRoles={['caregiver']}>
              <AppShell>
                <MessagesPage />
              </AppShell>
            </ProtectedRoute>
          }
        />

        {/* Doctor routes */}
        <Route
          path="/doctor"
          element={
            <ProtectedRoute allowedRoles={['doctor']}>
              <AppShell>
                <DoctorAppointments />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/patients"
          element={
            <ProtectedRoute allowedRoles={['doctor']}>
              <AppShell>
                <DoctorPatients />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/elders/:id"
          element={
            <ProtectedRoute allowedRoles={['doctor']}>
              <AppShell>
                <ElderDetail />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/doctor/messages"
          element={
            <ProtectedRoute allowedRoles={['doctor']}>
              <AppShell>
                <MessagesPage />
              </AppShell>
            </ProtectedRoute>
          }
        />

        {/* Admin routes */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AppShell>
                <AdminOverview />
              </AppShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <ProtectedRoute allowedRoles={['admin']}>
              <AppShell>
                <AdminUsers />
              </AppShell>
            </ProtectedRoute>
          }
        />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
