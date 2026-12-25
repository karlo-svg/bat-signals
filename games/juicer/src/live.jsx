// Start of the relay version. The relay puts the state, the role and the names on the page before this runs.
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import Live from './LivePage.jsx';
import { setPeople } from './people.js';
import './styles.css';

setPeople(window.BAT_BOOT.people);
createRoot(document.getElementById('root')).render(<MotionConfig reducedMotion="user"><Live boot={window.BAT_BOOT} /></MotionConfig>);
