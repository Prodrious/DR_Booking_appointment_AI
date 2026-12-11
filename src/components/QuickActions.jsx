import React from 'react';

export const QuickActions = ({ onSelect, onOpenBookAppointment, currentUser, disabled }) => {
  const role = currentUser?.role || 'guest';

  let items = [];

  if (role === 'provider') {
    items = [
      { label: "📋 Today's Appointments", query: 'Give me the todays appointment' },
      { label: '👨‍⚕️ Available Doctors', query: 'Who are the available doctors and specialists?' },
      { label: '🕒 Clinic Timings', query: 'What are the clinic opening hours?' }
    ];
  } else if (role === 'patient') {
    items = [
      { label: '📅 Book Appointment', action: 'book' },
      { label: '📋 My Appointments', query: 'Show my booked appointments' },
      { label: '👨‍⚕️ Available Doctors', query: 'Who are the available doctors and specialists?' },
      { label: '🕒 Clinic Timings', query: 'What are the clinic opening hours?' }
    ];
  } else {
    items = [
      { label: '📅 Book Appointment', action: 'book' },
      { label: '👨‍⚕️ Available Doctors', query: 'Who are the available doctors and specialists?' },
      { label: '🕒 Clinic Timings', query: 'What are the clinic opening hours?' }
    ];
  }

  const handleClick = (item) => {
    if (item.action === 'book' && onOpenBookAppointment) {
      onOpenBookAppointment();
    } else if (item.query) {
      onSelect(item.query);
    }
  };

  return (
    <div className="quick-actions-container">
      {items.map((item, idx) => (
        <button
          key={idx}
          className="quick-action-btn"
          onClick={() => handleClick(item)}
          disabled={disabled}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
};

