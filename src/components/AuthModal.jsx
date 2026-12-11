import React, { useState, useEffect } from 'react';
import { authService } from '../services/authService';
import './AuthModal.css';

export const AuthModal = ({ isOpen, onClose, onAuthSuccess }) => {
  const [activeTab, setActiveTab] = useState('signin'); // 'signin' | 'register'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState('patient');
  const [specialty, setSpecialty] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Reset error when switching tabs
  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    setError('');
  };

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      let user;
      if (activeTab === 'register') {
        user = await authService.register({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          role,
          specialty: role === 'provider' ? specialty.trim() : undefined
        });
      } else {
        user = await authService.login(email.trim(), password);
      }
      onAuthSuccess(user);
      onClose();
    } catch (err) {
      setError(err.message || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-modal-backdrop" onClick={onClose}>
      <div className="auth-modal-card" onClick={(e) => e.stopPropagation()}>
        {/* Close Button */}
        <button
          type="button"
          className="auth-close-btn"
          onClick={onClose}
          aria-label="Close dialog"
        >
          ✕
        </button>

        {/* Left Side: Medical Branding & Highlights */}
        <div className="auth-brand-panel">
          <div className="auth-brand-header">
            <span className="auth-brand-badge">CarePulse Hospital</span>
            <div className="auth-brand-icon-box">🩺</div>
            <h2 className="auth-brand-title">MedBot Clinical Portal</h2>
            <p className="auth-brand-tagline">
              Your Health, Our Priority. Secure patient consultations and physician clinical workflows.
            </p>
          </div>

          <div className="auth-brand-features">
            <div className="auth-brand-feature">
              <span className="auth-feature-dot">✓</span>
              <p>Direct scheduling with verified hospital specialists</p>
            </div>
            <div className="auth-brand-feature">
              <span className="auth-feature-dot">✓</span>
              <p>AI-assisted diagnostic laboratory report interpretation</p>
            </div>
            <div className="auth-brand-feature">
              <span className="auth-feature-dot">✓</span>
              <p>Role-based clinical security with encrypted patient records</p>
            </div>
          </div>

          <div className="auth-brand-footer">
            CarePulse Medical Center · Confidential & HIPAA Compliant
          </div>
        </div>

        {/* Right Side: Tabbed Form */}
        <div className="auth-form-panel">
          {/* Tabs */}
          <div className="auth-tab-bar">
            <button
              type="button"
              className={`auth-tab-btn ${activeTab === 'signin' ? 'active' : ''}`}
              onClick={() => handleTabSwitch('signin')}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`auth-tab-btn ${activeTab === 'register' ? 'active' : ''}`}
              onClick={() => handleTabSwitch('register')}
            >
              Register
            </button>
          </div>

          <div className="auth-panel-heading">
            <h3>{activeTab === 'signin' ? 'Welcome Back' : 'Create New Account'}</h3>
            <p>
              {activeTab === 'signin'
                ? 'Sign in to access your appointments and medical records.'
                : 'Join CarePulse as a patient or healthcare provider.'}
            </p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="auth-error-banner" role="alert">
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="auth-form">
            {activeTab === 'register' && (
              <div className="form-group">
                <label htmlFor="auth-fullname">Full Name</label>
                <input
                  id="auth-fullname"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Hardik Sompura"
                  autoFocus
                />
              </div>
            )}

            <div className="form-group">
              <label htmlFor="auth-email">Email Address</label>
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                autoFocus={activeTab === 'signin'}
              />
            </div>

            <div className="form-group">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>

            {activeTab === 'register' && (
              <>
                <div className="form-group">
                  <label htmlFor="auth-role">Account Type</label>
                  <select
                    id="auth-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                  >
                    <option value="patient">Patient (Book doctors, view own lab reports)</option>
                    <option value="provider">Healthcare Provider / Doctor (Clinical reviews, patient schedules)</option>
                  </select>
                </div>

                {role === 'provider' && (
                  <div className="form-group">
                    <label htmlFor="auth-specialty">Medical Specialty</label>
                    <input
                      id="auth-specialty"
                      type="text"
                      required
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      placeholder="e.g. Endocrinology & Diabetes"
                    />
                  </div>
                )}
              </>
            )}

            <button type="submit" className="auth-submit-btn" disabled={loading}>
              {loading && <span className="auth-spinner" />}
              <span>
                {loading
                  ? 'Authenticating...'
                  : activeTab === 'signin'
                  ? 'Sign In to Portal'
                  : 'Create Account'}
              </span>
            </button>
          </form>

          {/* Switch Tab Link */}
          <div className="auth-switch-footer">
            {activeTab === 'signin' ? (
              <p>
                Don't have an account?{' '}
                <button type="button" onClick={() => handleTabSwitch('register')}>
                  Register here
                </button>
              </p>
            ) : (
              <p>
                Already registered?{' '}
                <button type="button" onClick={() => handleTabSwitch('signin')}>
                  Sign in to your account
                </button>
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthModal;
