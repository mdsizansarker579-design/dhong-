import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './style.css';

class StartupErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('JARVIS startup error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <main style={{ minHeight: '100vh', background: '#08111f', color: '#eaf2ff', padding: '28px 18px', fontFamily: 'system-ui, sans-serif' }}>
          <section style={{ maxWidth: 680, margin: '40px auto', padding: 24, background: '#101d30', border: '1px solid #a34b55', borderRadius: 18 }}>
            <h1 style={{ color: '#9cddff' }}>J.A.R.V.I.S</h1>
            <h2>অ্যাপ চালু হতে সমস্যা হয়েছে</h2>
            <p>নিচের ত্রুটির তথ্যটি ডেভেলপমেন্টে কাজে লাগবে:</p>
            <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: '#ffb8b8', background: '#091525', padding: 14, borderRadius: 10 }}>{String(this.state.error?.stack || this.state.error)}</pre>
            <p>পেজটি রিফ্রেশ করে আবার চেষ্টা করুন।</p>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  document.body.innerHTML = '<main style="padding:24px;color:white;background:#08111f;min-height:100vh">JARVIS: root element পাওয়া যায়নি।</main>';
} else {
  createRoot(rootElement).render(
    <StartupErrorBoundary>
      <React.StrictMode><App /></React.StrictMode>
    </StartupErrorBoundary>
  );
}
