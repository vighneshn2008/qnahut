import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/unbounded';
import '@fontsource-variable/onest';
import '../../src/styles/global.css';
import '../../src/styles/landing.css';
import '../../src/styles/studio.css';
import '../site.css';
import './try.css';
import TryPage from './TryPage.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <TryPage />
  </React.StrictMode>,
);
