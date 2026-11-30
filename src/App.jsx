import React, { useState, useEffect, Component } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import LandingPage from './pages/LandingPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Kasir from './pages/Kasir.jsx';
import Produk from './pages/Produk.jsx';
import Pendapatan from './pages/Pendapatan.jsx';
import Pemasok from './pages/Pemasok.jsx';
import KelolaProfil from './pages/KelolaProfil.jsx';

import { AuthProvider, useAuth } from './context/AuthContext.jsx';

class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Terjadi kesalahan saat memuat halaman.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#f4f7f8] p-6 text-slate-800 dark:bg-slate-950 dark:text-slate-100">
          <div className="max-w-md w-full rounded-2xl border border-rose-200 bg-white p-6 shadow-sm dark:border-rose-900 dark:bg-slate-900 space-y-3">
            <h2 className="text-base font-extrabold text-rose-600 dark:text-rose-400">
              Gagal memuat halaman
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 break-words">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.reload();
              }}
              className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
            >
              Muat ulang halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function PrivateRoute({ children, authLoading, user }) {
  if (authLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#f4f7f8] text-sm text-slate-600 dark:bg-slate-950 dark:text-slate-400">
        Memeriksa sesi masuk...
      </div>
    );
  }
  return user ? children : <Navigate to="/login" replace />;
}

function AppRoutes({ darkMode, toggleDark }) {
  const { user, loading: authLoading } = useAuth();

  return (
    <Router>
      <RouteErrorBoundary>
        <Routes>
          <Route path="/" element={<LandingPage toggleDark={toggleDark} darkMode={darkMode} />} />
          <Route
            path="/register"
            element={<RegisterPage toggleDark={toggleDark} darkMode={darkMode} />}
          />
          <Route
            path="/login"
            element={<LoginPage toggleDark={toggleDark} darkMode={darkMode} />}
          />

          <Route
            path="/dashboard"
            element={
              <PrivateRoute authLoading={authLoading} user={user}>
                <Dashboard toggleDark={toggleDark} darkMode={darkMode} />
              </PrivateRoute>
            }
          />
          <Route
            path="/kasir"
            element={
              <PrivateRoute authLoading={authLoading} user={user}>
                <Kasir toggleDark={toggleDark} darkMode={darkMode} />
              </PrivateRoute>
            }
          />
          <Route
            path="/produk"
            element={
              <PrivateRoute authLoading={authLoading} user={user}>
                <Produk toggleDark={toggleDark} darkMode={darkMode} />
              </PrivateRoute>
            }
          />
          <Route
            path="/pendapatan"
            element={
              <PrivateRoute authLoading={authLoading} user={user}>
                <Pendapatan toggleDark={toggleDark} darkMode={darkMode} />
              </PrivateRoute>
            }
          />
          <Route
            path="/pemasok"
            element={
              <PrivateRoute authLoading={authLoading} user={user}>
                <Pemasok toggleDark={toggleDark} darkMode={darkMode} />
              </PrivateRoute>
            }
          />
          <Route
            path="/pengguna"
            element={
              <PrivateRoute authLoading={authLoading} user={user}>
                <KelolaProfil toggleDark={toggleDark} darkMode={darkMode} />
              </PrivateRoute>
            }
          />

          <Route
            path="*"
            element={
              authLoading ? null : <Navigate to={user ? '/dashboard' : '/'} replace />
            }
          />
        </Routes>
      </RouteErrorBoundary>
    </Router>
  );
}

export default function App() {
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const toggleDark = () => setDarkMode((prev) => !prev);

  return (
    <AuthProvider>
      <AppRoutes darkMode={darkMode} toggleDark={toggleDark} />
    </AuthProvider>
  );
}