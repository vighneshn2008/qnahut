import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/unbounded';
import '@fontsource-variable/onest';
import '../../src/styles/global.css';
import '../../src/styles/landing.css';
import '../../src/styles/studio.css';
import '../site.css';
import './guide.css';
import Guide from './Guide.jsx';

export function open(page, guide) {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <Guide page={page} guide={guide} />
    </React.StrictMode>,
  );
}
