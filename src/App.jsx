import React, { useState, useEffect } from 'react';
import ChatWidget, { ChatWidget as NamedChatWidget } from './components/ChatWidget';
import { AuthModal } from './components/AuthModal';
import { authService } from './services/authService';
import { appointmentService, DOCTORS } from './services/appointmentService';
import './App.css';

const Widget = ChatWidget || NamedChatWidget;

export default function App() {
  const [lastAppointmentIntent, setLastAppointmentIntent] = useState(null);
  const [currentUser, setCurrentUser] = useState(authService.getUser());
  const [showAuthModal, setShowAuthModal] = useState(false);

  const handleAppointmentIntent = (data) => {
    setLastAppointmentIntent(data);
  };

  useEffect(() => {
    // Check user profile if JWT exists
    authService.fetchProfile().then(u => {
      setCurrentUser(u);
      if (u && u.role === 'provider') {
        appointmentService.registerDoctor(u);
      }
    });
  }, []);

  const handleUserAuth = (u) => {
    setCurrentUser(u);
    setLastAppointmentIntent(null); // Clear previous patient's appointment notification
    if (u && u.role === 'provider') {
      appointmentService.registerDoctor(u);
    }
  };

  const handleLogout = () => {
    authService.logout();
    setCurrentUser({ role: 'guest', name: 'Guest Visitor' });
    setLastAppointmentIntent(null); // Clear previous patient's appointment notification
  };

  const currentRole = currentUser?.role || 'guest';
  const currentName = currentUser?.name || 'Guest Visitor';

  return (
    <div className="demo-app-root">
      {/* Top Navbar */}
      <header className="demo-navbar">
        <div className="demo-nav-brand">
          <div className="demo-nav-logo">🩺</div>
          <div>
            <h1 className="demo-logo-title">CarePulse Medical Center</h1>
            <span className="demo-logo-subtitle">MedBot Hospital Portal · Role-Based Consultation</span>
          </div>
        </div>

        {/* User Session Bar */}
        <div className="header-auth-bar">
          <div className="user-session-pill">
            <span className={`role-badge role-${currentRole}`}>
              {currentRole.toUpperCase()}
            </span>
            <span className="user-name">{currentName}</span>

            {currentRole !== 'guest' ? (
              <button className="auth-action-btn logout" onClick={handleLogout}>
                Logout
              </button>
            ) : (
              <button className="auth-action-btn login" onClick={() => setShowAuthModal(true)}>
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="demo-main-container">
        {/* Left Side: Mock Parent Web App */}
        <section className="mock-parent-webapp">
          {/* Welcome Card */}
          <div className="portal-hero">
            <span className="portal-pill">🔒 Role-Based Access Control Active</span>
            <h2 className="portal-title">Doctor Consultation & Lab Analysis Portal</h2>
            <p className="portal-desc">
              Experience the 5-layer architecture specified in the MedBot documentation.
              {currentRole === 'guest' && " You are currently in Guest Mode. Guests can ask health questions, but cannot upload reports without logging in."}
              {currentRole === 'patient' && " You are logged in as a Patient. You can book consultations with on-call specialists and upload lab reports with AI interpretation."}
              {currentRole === 'provider' && " You are logged in as a Provider. You can view your today's schedule and review clinical summaries."}
              {currentRole === 'admin' && " You are logged in as an Administrator. You have system rights over rules, knowledge base, and audit trails."}
            </p>

            {lastAppointmentIntent && (
              <div className="notification-toast">
                🔔 <strong>Hospital Portal Integration:</strong> {lastAppointmentIntent.appointment ? (
                  <span>Appointment confirmed for <strong>{lastAppointmentIntent.appointment.patientName}</strong> with <strong>{lastAppointmentIntent.appointment.doctorName}</strong> on <strong>{lastAppointmentIntent.appointment.date} at {lastAppointmentIntent.appointment.time}</strong>!</span>
                ) : (
                  <span>Appointment intent captured: <em>"{lastAppointmentIntent.query}"</em></span>
                )}
              </div>
            )}
          </div>

          {/* Hospital Specialists Roster Card */}
          <div className="integration-box">
            <div className="section-header-row">
              <div>
                <h3>Hospital Specialists Roster</h3>
                <p>Verified on-duty physicians available for booking in the CarePulse system</p>
              </div>
              <span className="roster-count-badge">{DOCTORS.length} Doctors Active</span>
            </div>

            <div className="doctor-cards-grid">
              {DOCTORS.map((doc) => {
                const initials = doc.name.replace(/^Dr\.\s*/, '').split(' ').map(n => n[0]).join('').substring(0, 2);
                return (
                  <div key={doc.id || doc.name} className="doctor-card">
                    <div className="doc-avatar">{initials}</div>
                    <div className="doc-meta">
                      <h4>{doc.name}</h4>
                      <p>{doc.specialty}</p>
                      <span className="doc-badge">🕒 {doc.schedule}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Role Capabilities Matrix Card */}
          <div className="integration-box">
            <h3>Active Role Permissions (Section 4.2 Matrix)</h3>
            <p>Access privileges automatically applied based on your authenticated role</p>
            <div className="permissions-summary-grid">
              <div className={`perm-card ${['guest', 'patient', 'provider', 'admin'].includes(currentRole) ? 'allowed' : 'denied'}`}>
                <span className="perm-status">✅</span>
                <div>
                  <strong>Health & Wellness Q&A</strong>
                  <p>Allowed for all roles</p>
                </div>
              </div>

              <div className={`perm-card ${currentRole === 'patient' ? 'allowed' : 'denied'}`}>
                <span className="perm-status">{currentRole === 'patient' ? '✅' : '🔒'}</span>
                <div>
                  <strong>Doctor Appointment Booking</strong>
                  <p>{currentRole === 'patient' ? 'Authorized (Book existing doctors)' : 'Requires Patient Role'}</p>
                </div>
              </div>

              <div className={`perm-card ${currentRole === 'provider' ? 'allowed' : 'denied'}`}>
                <span className="perm-status">{currentRole === 'provider' ? '✅' : '🔒'}</span>
                <div>
                  <strong>Daily Patient Schedule</strong>
                  <p>{currentRole === 'provider' ? "Active (Order of today's scheduling)" : 'Doctors Only'}</p>
                </div>
              </div>

              <div className={`perm-card ${currentRole === 'patient' ? 'allowed' : 'denied'}`}>
                <span className="perm-status">{currentRole === 'patient' ? '✅' : '🔒'}</span>
                <div>
                  <strong>Upload Medical Report (PDF)</strong>
                  <p>{currentRole === 'patient' ? 'Authorized (With Consent)' : 'Requires Patient Role'}</p>
                </div>
              </div>

              <div className={`perm-card ${['patient', 'provider'].includes(currentRole) ? 'allowed' : 'denied'}`}>
                <span className="perm-status">{['patient', 'provider'].includes(currentRole) ? '✅' : '🔒'}</span>
                <div>
                  <strong>Lab Metric Extraction & Insights</strong>
                  <p>{['patient', 'provider'].includes(currentRole) ? 'Active' : 'Locked for Guests/Admins'}</p>
                </div>
              </div>

              <div className={`perm-card ${currentRole === 'admin' ? 'allowed' : 'denied'}`}>
                <span className="perm-status">{currentRole === 'admin' ? '✅' : '🔒'}</span>
                <div>
                  <strong>Audit Logs & Rule Administration</strong>
                  <p>{currentRole === 'admin' ? 'Active' : 'Restricted to Admin'}</p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Floating Chat Widget Trigger & Popup (Opens on click) */}
      {Widget && (
        <Widget
          key={currentUser?.id || currentUser?.email || 'guest'}
          inline={false}
          title="MedBot Health Assistant"
          subtitle="CarePulse Medical Center"
          currentUser={currentUser}
          onAppointmentIntent={handleAppointmentIntent}
          onRequireAuth={handleUserAuth}
        />
      )}

      {/* Auth Modal Triggered from Header */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        onAuthSuccess={handleUserAuth}
      />
    </div>
  );
}
