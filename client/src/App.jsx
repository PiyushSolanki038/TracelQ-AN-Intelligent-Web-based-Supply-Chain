import { Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import ProductDetails from './pages/ProductDetails';
import Batches from './pages/Batches';
import BatchDetails from './pages/BatchDetails';
import BatchLabel from './pages/BatchLabel';
import Locations from './pages/Locations';
import LocationDetails from './pages/LocationDetails';
import Shipments from './pages/Shipments';
import ShipmentDetails from './pages/ShipmentDetails';
import Trace from './pages/Trace';
import Quality from './pages/Quality';
import Defects from './pages/Defects';
import DefectDetails from './pages/DefectDetails';
import Reports from './pages/Reports';
import Users from './pages/Users';
import AuditLogs from './pages/AuditLogs';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';
import Landing from './pages/Landing';
import Signup from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import AuthCallback from './pages/AuthCallback';
import Onboarding from './pages/Onboarding';
import PublicTrace from './pages/PublicTrace';
import Analytics from './pages/Analytics';
import Privacy from './pages/Privacy';
import RecallDrill from './pages/RecallDrill';
import Scan from './pages/Scan';
import WakeBanner from './components/WakeBanner';

export default function App() {
  return (
    <>
    <WakeBanner />
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/p/:id" element={<PublicTrace />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/home" element={<Landing />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/products" element={<Products />} />
        <Route path="/products/:id" element={<ProductDetails />} />
        <Route path="/batches" element={<Batches />} />
        <Route path="/batches/:id" element={<BatchDetails />} />
        <Route path="/batches/:id/label" element={<BatchLabel />} />
        <Route path="/locations" element={<Locations />} />
        <Route path="/locations/:id" element={<LocationDetails />} />
        <Route path="/shipments" element={<Shipments />} />
        <Route path="/shipments/:id" element={<ShipmentDetails />} />
        <Route path="/trace" element={<Trace />} />
        <Route path="/quality" element={<Quality />} />
        <Route path="/defects" element={<Defects />} />
        <Route path="/defects/:id" element={<DefectDetails />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/analytics" element={<Analytics />} />
        <Route path="/recall-drill/:id" element={<RecallDrill />} />
        <Route path="/scan" element={<Scan />} />
        <Route path="/users" element={<ProtectedRoute roles={['ADMIN']}><Users /></ProtectedRoute>} />
        <Route path="/audit" element={<ProtectedRoute roles={['ADMIN']}><AuditLogs /></ProtectedRoute>} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </>
  );
}
