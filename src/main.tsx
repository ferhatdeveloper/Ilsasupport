import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { LanguageProvider } from './i18n';
import { applyDocumentLocale, detectInitialLocale } from './i18n/translate';
import './index.css';
import './styles/legacy-overrides.css';

if (typeof document !== 'undefined') {
  applyDocumentLocale(detectInitialLocale());
}

createRoot(document.getElementById('root')!).render(
  <LanguageProvider>
    <App />
  </LanguageProvider>,
);
  