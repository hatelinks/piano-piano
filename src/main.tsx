import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RecorderApp } from './ui/recorder/RecorderApp';
import './ui/styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RecorderApp />
  </StrictMode>,
);
