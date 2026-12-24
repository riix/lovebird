import React from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider, createBrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import { startWheelGlide } from './utils/wheelGlide.js';
import './styles/app.less';

// iOS Safari는 터치 리스너가 하나라도 있어야 :active(누르는 순간 반응)를 보여줘요.
document.addEventListener('touchstart', () => {}, { passive: true });

startWheelGlide();

// 화면 나누기는 App의 <Routes>가 해요. 나가기 전에 묻기(useBlocker, 회비 계산기)를 쓰려고 이 방식의 라우터로 감싸요.
const router = createBrowserRouter([{ path: '*', element: <App /> }]);

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RouterProvider router={router} />
  </React.StrictMode>,
);
