import './polyfills';
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('MedBot UI Error caught by boundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          padding: '40px',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          maxWidth: '650px',
          margin: '50px auto',
          background: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #cbd5e1',
          boxShadow: '0 10px 25px rgba(0,0,0,0.08)'
        }}>
          <h2 style={{ color: '#dc2626', marginTop: 0, fontSize: '20px' }}>⚠️ Application Encountered an Error</h2>
          <div style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            padding: '12px 16px',
            borderRadius: '8px',
            fontWeight: '600',
            fontSize: '14px',
            marginBottom: '14px'
          }}>
            {this.state.error?.name || 'Error'}: {this.state.error?.message || String(this.state.error)}
          </div>
          <pre style={{
            background: '#f1f5f9',
            padding: '16px',
            borderRadius: '10px',
            overflowX: 'auto',
            fontSize: '12px',
            color: '#0f172a',
            border: '1px solid #e2e8f0',
            whiteSpace: 'pre-wrap'
          }}>
            {this.state.error?.stack || 'No stack trace available'}
          </pre>
          <div style={{ marginTop: '20px', display: 'flex', gap: '10px' }}>
            <button
              onClick={() => {
                localStorage.clear();
                window.location.reload();
              }}
              style={{
                background: '#0284c7',
                color: 'white',
                border: 'none',
                padding: '10px 18px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '600',
                fontSize: '13px'
              }}
            >
              Reset Session & Reload
            </button>
            <button
              onClick={() => window.location.reload()}
              style={{
                background: '#e2e8f0',
                color: '#334155',
                border: 'none',
                padding: '10px 18px',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: '600',
                fontSize: '13px'
              }}
            >
              Just Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
