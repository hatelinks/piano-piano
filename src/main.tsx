import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CheckApp } from './ui/check/CheckApp';
import './ui/styles.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CheckApp />
  </StrictMode>,
);
