import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (new URLSearchParams(window.location.search).has('popup')) {
  document.documentElement.style.background = 'transparent';
  document.body.style.background = 'transparent';
}

createRoot(document.getElementById('root')!).render(<App />);
