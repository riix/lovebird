import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import { startWheelGlide } from './utils/wheelGlide.js';
import './styles/app.less';

// iOS Safari는 터치 리스너가 하나라도 있어야 :active(누르는 순간 반응)를 보여줘요.
document.addEventListener('touchstart', () => {}, { passive: true });

startWheelGlide();

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
