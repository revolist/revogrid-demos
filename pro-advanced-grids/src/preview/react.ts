import { createElement, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import '../styles/standalone.scss';

export function mountReact(component: ComponentType) {
  createRoot(document.querySelector<HTMLElement>('#app')!).render(
    createElement(component),
  );
}
