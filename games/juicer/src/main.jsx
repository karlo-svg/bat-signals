import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import App from './App.jsx';
import { setPeople } from './people.js';
import './styles.css';

setPeople({ drinker: 'Juice VIP', maker: 'Karlo' }); // stand-ins for the mockup; the real page gets its names from the relay

createRoot(document.getElementById('root')).render(
  <StrictMode><MotionConfig reducedMotion="user"><App /></MotionConfig></StrictMode>,
);
