import React, { useState, useEffect } from 'react';
import { authService } from '../services/authService';

export const ConsentModal = ({ isOpen, onClose, onConsentGranted, fileName }) => {
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAgreed(false);
      setLoading(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleConfirm = async () => {
    if (!agreed) return;
    setLoading(true);
    try {
      await authService.recordConsent('report_upload_and_analysis');
    } catch (err) {
      console.warn('Consent logging (offline):', err);
    } finally {
      setLoading(false);
      onConsentGranted();
      onClose();
    }
  };

  return (
    <div className="consent-modal-backdrop" onClick={onClose}>
      <div className="consent-modal-card" onClick={e => e.stopPropagation()}>
        <div className="consent-modal-header">
          <div className="consent-title-box">
            <span className="consent-badge">📋 Patient Consent Required</span>
            <h3>Document Analysis Authorization</h3>
            <p>Clinical Privacy & DPDP Compliance</p>
          </div>
          <button type="button" className="consent-close-btn" onClick={onClose}>✕</button>
        </div>

        <div className="consent-body">
          <p>
            You are uploading <strong>{fileName}</strong> to MedBot.
          </p>
          <div className="consent-terms">
            <ul>
              <li>Your lab report will be processed to extract diagnostic measurements (such as blood sugar, HbA1c, and vitamins).</li>
              <li>MedBot provides plain-language explanations and suggestions, but does <strong>not</strong> provide a medical diagnosis or prescribe medication.</li>
              <li>Your extracted values remain isolated under your account and can be reviewed with your attending physician.</li>
            </ul>
          </div>

          <label className="consent-checkbox-row">
            <input
              type="checkbox"
              checked={agreed}
              onChange={e => setAgreed(e.target.checked)}
            />
            <span>I give consent for MedBot to extract and analyze my lab test values for scheduling and report comprehension.</span>
          </label>
        </div>

        <div className="consent-footer">
          <button type="button" className="consent-cancel-btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="consent-accept-btn"
            disabled={!agreed || loading}
            onClick={handleConfirm}
          >
            {loading ? 'Processing...' : 'Confirm & Analyze'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConsentModal;

