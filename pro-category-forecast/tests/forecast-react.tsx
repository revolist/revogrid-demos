import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import Forecast from '../src/react/Forecast';
createRoot(document.getElementById('app')!).render(createElement(Forecast));
