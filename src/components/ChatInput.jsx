import React, { useState, useRef, useEffect } from 'react';
import { extractMetricsFromFile } from '../services/fileMetricsService';
import {
  validateChatInput,
  validateFileUpload,
  MAX_CHAT_INPUT_LENGTH
} from '../services/guardrailsService';

export const ChatInput = ({ 
  onSend, 
  onFileUpload, 
  disabled, 
  placeholder = 'Type a question or upload a file...',
  showUpload = true
}) => {
  const [text, setText] = useState('');
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [validationError, setValidationError] = useState('');
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!disabled && inputRef.current) {
      inputRef.current.focus();
    }
  }, [disabled]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (disabled || isProcessingFile) return;

    const check = validateChatInput(text);
    if (!check.valid) {
      setValidationError(check.reason.replace(/\*\*/g, ''));
      return;
    }

    setValidationError('');
    onSend(check.sanitized);
    setText('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const fileCheck = validateFileUpload(file);
    if (!fileCheck.valid) {
      setValidationError(fileCheck.reason.replace(/\*\*/g, ''));
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return;
    }

    setValidationError('');
    try {
      setIsProcessingFile(true);
      const metrics = await extractMetricsFromFile(file);
      if (onFileUpload) {
        onFileUpload(file, metrics);
      }
    } catch (err) {
      console.error('File parsing error:', err);
      setValidationError('Unable to parse the selected file.');
    } finally {
      setIsProcessingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="chat-input-wrapper">
      {validationError && (
        <div className="chat-input-warning" role="alert">
          <span>{validationError}</span>
          <button
            type="button"
            className="warning-dismiss-btn"
            onClick={() => setValidationError('')}
            aria-label="Dismiss warning"
          >
            ✕
          </button>
        </div>
      )}
      <form className="chat-input-container" onSubmit={handleSubmit}>
        {/* File upload attachment pin (hidden for Guest users) */}
        {showUpload && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              style={{ display: 'none' }}
              onChange={handleFileChange}
              disabled={disabled || isProcessingFile}
              accept=".txt,.csv,.json,.pdf,.doc,.docx,.log,.md,text/*"
            />

            <button
              type="button"
              className="chat-upload-btn"
              onClick={() => fileInputRef.current?.click()}
              disabled={disabled || isProcessingFile}
              title="Upload file or medical lab report"
              aria-label="Upload file"
            >
              {isProcessingFile ? (
                <span className="upload-spinner"></span>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                </svg>
              )}
            </button>
          </>
        )}

        <input
          ref={inputRef}
          type="text"
          className="chat-input-field"
          value={text}
          maxLength={MAX_CHAT_INPUT_LENGTH}
          onChange={(e) => {
            setText(e.target.value);
            if (validationError) setValidationError('');
          }}
          onKeyDown={handleKeyDown}
          placeholder={isProcessingFile ? 'Extracting metrics from file...' : placeholder}
          disabled={disabled || isProcessingFile}
        />

        <button
          type="submit"
          className="chat-send-btn"
          disabled={disabled || isProcessingFile || !text.trim()}
          title="Send message"
          aria-label="Send message"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <line x1="22" y1="2" x2="11" y2="13"></line>
            <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
          </svg>
        </button>
      </form>
    </div>
  );
};
