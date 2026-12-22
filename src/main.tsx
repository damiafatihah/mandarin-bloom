import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts';
import './styles/global.css';
import App from './App';
import { registerSW } from 'virtual:pwa-register';
import { captureAuthLink } from './sync/authLink';

// Read an email sign-in link's details before the first redirect can drop them.
captureAuthLink();

// Offline support. With autoUpdate, a newly deployed version replaces the saved copy and the page refreshes once
// (progress is saved after every tap, so nothing is lost).
if (!import.meta.env.DEV) registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
