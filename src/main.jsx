import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { silenceSpaceBar } from './utils/keys.js';
import '@fontsource-variable/unbounded';
import '@fontsource-variable/onest';
import './styles/global.css';
import './styles/landing.css';
import './styles/studio.css';
import './styles/home.css';

silenceSpaceBar();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
