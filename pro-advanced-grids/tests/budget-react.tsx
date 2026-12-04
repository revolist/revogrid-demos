import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import ProjectBudget from '../src/examples/budget/react/ProjectBudget.react';
createRoot(document.getElementById('app')!).render(createElement(ProjectBudget));
