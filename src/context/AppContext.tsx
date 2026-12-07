import React from 'react';
import { AuthProvider, useAuthState } from './AuthContext';
import { NavigationProvider, useNavigationState } from './NavigationContext';
import { WorkspaceProvider, useWorkspaceState } from './WorkspaceContext';

export function AppProvider({ children }: { children: React.ReactNode }) {
  return (
    <NavigationProvider>
      <AuthProvider>
        <WorkspaceProvider>{children}</WorkspaceProvider>
      </AuthProvider>
    </NavigationProvider>
  );
}

export function useApp() {
  const nav = useNavigationState();
  const auth = useAuthState();
  const ws = useWorkspaceState();

  return {
    ...nav,
    ...auth,
    ...ws,
  };
}

export { useAuthState, useNavigationState, useWorkspaceState };
