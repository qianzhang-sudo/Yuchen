import React from 'react';
import ReactDOM from 'react-dom/client';
import { DeviceSimulator } from './components/DeviceSimulator';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <DeviceSimulator />
  </React.StrictMode>,
);
