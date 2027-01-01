import '@fontsource-variable/noto-serif-display/wght.css';
import '@fontsource-variable/commissioner/wght.css';
import './tv.css';
import { createRoot } from 'react-dom/client';
import { Tv } from './Tv';

createRoot(document.getElementById('root')!).render(<Tv />);
