
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { installSessionGuard } from './services/session';

// Before the first render, so every API call is covered (ended sessions -> login page).
installSessionGuard();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
