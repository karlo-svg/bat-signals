// Entry for the real gift: the same game, with the online relay as its store and no tester panel.
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import App from './App.jsx';
import { connect } from './store-relay.js';
import './styles.css';

const relay = connect();
createRoot(document.getElementById('root')).render(
  <MotionConfig reducedMotion="user">
    {relay ? <App relay={relay} /> : <main><p className="center">This page opens from the link in your email.</p></main>}
  </MotionConfig>
);
