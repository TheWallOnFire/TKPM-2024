import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { LanguageProvider } from './contexts/LanguageContext';
import { CartProvider } from './contexts/CartContext';
import { Toaster } from 'react-hot-toast';

import AppRouterProvider from './routes/AppRouterProvider';

export default function App() {
  return (
    <LanguageProvider>
      <ThemeProvider>
        <AuthProvider>
          <CartProvider>
            <AppRouterProvider />
            <Toaster
              position="bottom-right"
              toastOptions={{
                style: {
                  background: 'var(--color-surface)',
                  color: 'var(--color-on-surface)',
                  border: '1px solid rgba(157, 0, 255, 0.2)',
                  borderRadius: '12px',
                },
              }}
              containerStyle={{ pointerEvents: 'none' }}
            />
          </CartProvider>
        </AuthProvider>
      </ThemeProvider>
    </LanguageProvider>
  );
}
