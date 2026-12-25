import AuthShell from '../components/AuthShell';
import { PasswordInput } from '../components/Theme';
import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { GraduationCap, AlertCircle, Info, CheckCircle2, ShieldAlert, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';

export const LoginPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // Popup states for exact required modal alerts
  const [modalConfig, setModalConfig] = useState({
    isOpen: false,
    title: '',
    message: '',
    type: 'error', // 'error', 'warning', 'info'
    showRegisterLink: false,
  });

  // Check navigation flash messages
  useEffect(() => {
    if (location.state?.approvalNotice) {
      setModalConfig({
        isOpen: true,
        title: 'Registration Submitted',
        message: location.state.approvalNotice,
        type: 'info',
        showRegisterLink: false,
      });
    } else if (location.state?.successMessage) {
      setModalConfig({
        isOpen: true,
        title: 'Welcome to True Guidance',
        message: location.state.successMessage,
        type: 'success',
        showRegisterLink: false,
      });
    } else if (location.state?.adminNotice) {
      setModalConfig({
        isOpen: true,
        title: 'Admin Access',
        message: location.state.adminNotice,
        type: 'info',
        showRegisterLink: false,
      });
    }
  }, [location.state]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) return;

    setLoading(true);
    try {
      const user = await login(email, password);
      // Success: redirect based on role
      if (user.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      console.error('Login error response:', err);
      const status = err.response?.status;
      const data = err.response?.data || {};
      const errorCode = data.errorCode;
      const msg = data.message || (!err.response ? 'Unable to connect to backend server. Please make sure the backend server is running on port 5000.' : 'Login failed.');

      if (status === 404 || errorCode === 'NOT_FOUND') {
        setModalConfig({
          isOpen: true,
          title: 'Account Not Found',
          message: 'No account found. Please register first.',
          type: 'error',
          showRegisterLink: true,
        });
      } else if (status === 403 && errorCode === 'PENDING') {
        setModalConfig({
          isOpen: true,
          title: 'Pending Verification',
          message: 'Your account is pending admin approval.',
          type: 'warning',
          showRegisterLink: false,
        });
      } else if (status === 403 && errorCode === 'REJECTED') {
        setModalConfig({
          isOpen: true,
          title: 'Registration Status',
          message: 'Your registration was not approved. Contact the administrator.',
          type: 'error',
          showRegisterLink: false,
        });
      } else if (status === 401 || errorCode === 'INVALID_CREDENTIALS') {
        setModalConfig({
          isOpen: true,
          title: 'Authentication Error',
          message: 'Incorrect email or password.',
          type: 'error',
          showRegisterLink: false,
        });
      } else {
        setModalConfig({
          isOpen: true,
          title: 'Login Error',
          message: msg,
          type: 'error',
          showRegisterLink: false,
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Welcome Back" subtitle="Sign in to continue your academic journey.">
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 sm:px-10 rounded-2xl shadow-xl border border-slate-100">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                University Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gls.edu.in"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-navy-800/20 focus:border-navy-800 transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Password</label>
              </div>
              <PasswordInput
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-navy-800/20 focus:border-navy-800 transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 rounded-xl bg-navy-800 hover:bg-navy-900 text-white font-bold text-sm shadow-md transition-all disabled:opacity-60"
            >
              {loading ? 'Authenticating...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 text-center text-xs text-slate-500">
            Don't have an account?{' '}
            <Link to="/register" className="font-bold text-sky-600 hover:text-sky-700">
              Register here
            </Link>
          </div>
        </div>
      </div>

      {/* Required Error / Notification Modal Popup */}
      <Modal
        isOpen={modalConfig.isOpen}
        onClose={() => setModalConfig((prev) => ({ ...prev, isOpen: false }))}
        title={modalConfig.title}
        maxWidth="max-w-md"
      >
        <div className="text-center py-2">
          <div className="w-12 h-12 rounded-full mx-auto flex items-center justify-center mb-3">
            {modalConfig.type === 'error' && (
              <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
                <AlertCircle className="w-6 h-6" />
              </div>
            )}
            {modalConfig.type === 'warning' && (
              <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center">
                <ShieldAlert className="w-6 h-6" />
              </div>
            )}
            {(modalConfig.type === 'info' || modalConfig.type === 'success') && (
              <div className="w-12 h-12 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
            )}
          </div>

          <p className="text-sm font-semibold text-slate-800 mb-5 leading-relaxed">
            {modalConfig.message}
          </p>

          <div className="flex flex-col gap-2">
            {modalConfig.showRegisterLink ? (
              <Link
                to="/register"
                className="w-full py-2.5 px-4 rounded-xl bg-navy-800 text-white font-bold text-xs hover:bg-navy-900 transition-colors flex items-center justify-center gap-1.5"
                onClick={() => setModalConfig((prev) => ({ ...prev, isOpen: false }))}
              >
                <span>Go to Registration</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setModalConfig((prev) => ({ ...prev, isOpen: false }))}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs hover:bg-slate-200 transition-colors"
              >
                Dismiss
              </button>
            )}
          </div>
        </div>
      </Modal>
    </AuthShell>
  );
};

export default LoginPage;
