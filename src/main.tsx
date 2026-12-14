import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@/ui/design-system/tokens.css';
import '@/ui/design-system/atmosphere.css';
import '@/ui/i18n';
import { App } from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root container #root was not found in index.html');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
