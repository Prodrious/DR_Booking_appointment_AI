import React, { useState, useEffect } from 'react';
import { DOCTORS, appointmentService, getTodayDateString } from '../services/appointmentService';
import './AppointmentModal.css';

export const AppointmentModal = ({ isOpen, onClose, currentUser, onAppointmentBooked }) => {
  const [portalDoctors, setPortalDoctors] = useState(() => appointmentService.getDoctors());
  const [selectedDoctorId, setSelectedDoctorId] = useState(() => {
    const docs = appointmentService.getDoctors();
    return docs.length > 0 ? docs[0].id : '';
  });
  const [date, setDate] = useState(getTodayDateString());
  const [time, setTime] = useState('10:00 AM');
  const [reason, setReason] = useState('Routine consultation & checkup');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successData, setSuccessData] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setSuccessData(null);
      setIsSubmitting(false);
      appointmentService.fetchPortalDoctors().then(docs => {
        if (docs && docs.length > 0) {
          setPortalDoctors(docs);
          setSelectedDoctorId(prev => {
            if (prev && docs.some(d => d.id === prev)) return prev;
            return docs[0].id;
          });
        }
      });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const selectedDoctor = portalDoctors.find(d => d.id === selectedDoctorId) || portalDoctors[0] || DOCTORS[0];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const patientName = currentUser?.name || 'Patient';
      const patientId = currentUser?.id || (currentUser?.email ? 'usr_' + currentUser.email.toLowerCase().replace(/[^a-z0-9]/g, '_') : 'usr_patient_' + Date.now());
      const patientEmail = currentUser?.email || '';

      const booked = await appointmentService.bookAppointment({
        doctorId: selectedDoctor.id,
        doctorName: selectedDoctor.name,
        specialty: selectedDoctor.specialty,
        patientId,
        patientName,
        patientEmail,
        date,
        time,
        reason
      });

      setSuccessData(booked);
      if (onAppointmentBooked) {
        onAppointmentBooked(booked);
      }
    } catch (err) {
      console.error('Failed to book appointment:', err);
      alert('Error booking appointment. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setSuccessData(null);
    onClose();
  };

  return (
    <div className="appointment-modal-backdrop" onClick={handleClose}>
      <div className="appointment-modal-card" onClick={e => e.stopPropagation()}>
        <div className="appointment-modal-header">
          <div className="appointment-header-title">
            <span className="appointment-badge">🩺 Doctor Appointment</span>
            <h3>Schedule a Doctor Consultation</h3>
            <p>Select your specialist, date, and preferred consultation time</p>
          </div>
          <button className="appointment-close-btn" onClick={handleClose}>✕</button>
        </div>

        {successData ? (
          <div className="appointment-success-box">
            <div className="success-icon-badge">✅</div>
            <h4>Appointment Confirmed!</h4>
            <p className="success-desc">
              Your appointment has been successfully booked with <strong>{successData.doctorName}</strong>.
            </p>

            <div className="appointment-summary-card">
              <div className="summary-row">
                <span className="summary-label">Patient:</span>
                <span className="summary-val">{successData.patientName}</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">Doctor:</span>
                <span className="summary-val">{successData.doctorName} ({successData.specialty})</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">Date:</span>
                <span className="summary-val">{successData.date}</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">Time:</span>
                <span className="summary-val highlight-time">⏰ {successData.time}</span>
              </div>
              <div className="summary-row">
                <span className="summary-label">Reason:</span>
                <span className="summary-val">{successData.reason}</span>
              </div>
            </div>

            <div className="success-note">
              🔔 <em>This will appear immediately on the doctor's daily schedule when they query their appointments!</em>
            </div>

            <button className="appointment-done-btn" onClick={handleClose}>
              Done & Return to Chat
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="appointment-form">
            {/* Doctor Selection */}
            <div className="form-group">
              <label>Select Doctor & Specialist</label>
              <select
                value={selectedDoctorId}
                onChange={e => setSelectedDoctorId(e.target.value)}
                className="appointment-select"
              >
                {portalDoctors.map(doc => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name} — {doc.specialty} ({doc.schedule || 'Active Portal Specialist'})
                  </option>
                ))}
              </select>
            </div>

            {/* Doctor Info Pill */}
            <div className="selected-doctor-info">
              <div><strong>Clinic Hours:</strong> {selectedDoctor.schedule || 'Monday-Friday 9:00 AM - 5:00 PM'}</div>
              <div className="specialty-tag">🩺 {selectedDoctor.specialty || 'Specialist'}</div>
            </div>

            <div className="form-row-2">
              {/* Date */}
              <div className="form-group">
                <label>Appointment Date</label>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={e => setDate(e.target.value)}
                  className="appointment-input"
                />
              </div>

              {/* Time Slot */}
              <div className="form-group">
                <label>Time Slot</label>
                <select
                  value={time}
                  onChange={e => setTime(e.target.value)}
                  className="appointment-select"
                >
                  {(selectedDoctor.availableSlots || ['08:30 AM', '09:30 AM', '10:30 AM', '11:30 AM', '01:30 PM', '02:30 PM', '03:30 PM']).map(slot => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Patient Name Preview */}
            <div className="form-group">
              <label>Patient Name</label>
              <input
                type="text"
                disabled
                value={currentUser?.name || 'Patient'}
                className="appointment-input disabled"
              />
            </div>

            {/* Reason */}
            <div className="form-group">
              <label>Reason for Visit / Symptoms</label>
              <input
                type="text"
                required
                value={reason}
                onChange={e => setReason(e.target.value)}
                placeholder="e.g. HbA1c review, diabetes consultation, skin rash"
                className="appointment-input"
              />
            </div>

            {/* Submit Buttons */}
            <div className="appointment-actions">
              <button
                type="button"
                className="appointment-cancel-btn"
                onClick={handleClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="appointment-submit-btn"
              >
                {isSubmitting ? 'Booking...' : 'Confirm Appointment'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

