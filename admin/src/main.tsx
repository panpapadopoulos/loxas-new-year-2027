import '@fontsource-variable/noto-serif-display/wght.css';
import '@fontsource-variable/commissioner/wght.css';
import './admin.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Admin } from './Admin';

createRoot(document.getElementById('root')!).render(<StrictMode><Admin /></StrictMode>);
