import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import 'katex/dist/katex.min.css';
import App from './App.tsx';
import { ThemeProvider } from './context/ThemeContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user">
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </MotionConfig>
);
