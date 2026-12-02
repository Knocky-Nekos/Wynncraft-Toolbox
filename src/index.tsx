// src/index.tsx
import { render } from 'solid-js/web';
import App from './App';
import './index.css';

const root = document.getElementById('root');

// HARD GUARD: the toolbox must never boot inside a frame.
// (The hidden Wynnbuilder engine frame must only ever contain Wynnbuilder.)
const isNested = (() => {
  try { return window.self !== window.top; } catch { return true; }
})();

if (isNested) {
  if (root) root.remove();
} else {
  if (import.meta.env.DEV && !(root instanceof HTMLElement)) {
    throw new Error('Root element not found. Did you forget to add it to your index.html?');
  }
  render(() => <App />, root!);
}