import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';

/**
 * As telas são carregadas sob demanda. Depois de um deploy, uma aba aberta há
 * tempo pode pedir um chunk que não existe mais: recarrega a página (uma vez a
 * cada 30 s, para não entrar em loop se o servidor estiver fora). Se ainda
 * falhar, o erro segue para o React.
 */
const RELOAD_KEY = 'aplica:chunk-reload-at';
window.addEventListener('vite:preloadError', (event) => {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (Date.now() - last < 30_000) return;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    return; // sem sessionStorage não dá para evitar o loop: deixa o erro seguir
  }
  event.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
