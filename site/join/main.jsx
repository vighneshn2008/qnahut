import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/unbounded';
import '@fontsource-variable/onest';
import '../../src/styles/global.css';
import '../../src/styles/studio.css';
import './join.css';
import JoinPage from './JoinPage.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <JoinPage />
  </React.StrictMode>,
);
