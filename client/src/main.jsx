import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles/global.css';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { applyAppearance, getAppearance } from './utils/appearance';
import breadFavicon from './assets/bread-favicon.png';

// Apply the saved accent colour and table density before anything is drawn
applyAppearance(getAppearance());

const faviconEl = document.querySelector("link[rel='icon']");
if (faviconEl) {
  faviconEl.type = 'image/png';
  faviconEl.href = breadFavicon;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);