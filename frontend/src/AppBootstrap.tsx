import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { MasterDataProvider } from './context/MasterDataContext';
import { RealtimeProvider } from './context/RealtimeContext';
import { ErrorBoundary } from './components/common/ErrorBoundary';

interface AppBootstrapProps {
  children: React.ReactNode;
}

export const AppBootstrap: React.FC<AppBootstrapProps> = ({ children }) => {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <RealtimeProvider>
            <MasterDataProvider>
              <BrowserRouter>
                {children}
              </BrowserRouter>
            </MasterDataProvider>
          </RealtimeProvider>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
};

export default AppBootstrap;
