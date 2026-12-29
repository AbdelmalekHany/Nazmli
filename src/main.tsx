import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const windowParams = new URLSearchParams(window.location.search);
if (!windowParams.has('popup') && !windowParams.has('island') && window.wails?.flags) {
  window.wails.flags.borderThickness = 4;
}

if (windowParams.has('popup') || windowParams.has('island')) {
  document.documentElement.style.background = 'transparent';
  document.body.style.background = 'transparent';
}

createRoot(document.getElementById('root')!).render(<App />);
