import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';

// Lets iPhone Safari show the pressed look (:active) on keys.
document.addEventListener('touchstart', () => {}, { passive: true });

createRoot(document.getElementById('root')).render(<App />);
