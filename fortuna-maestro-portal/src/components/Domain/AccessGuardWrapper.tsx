import React from 'react';

interface AccessGuardWrapperProps {
  allowed: boolean;
  fallback?: React.ReactNode;
  children: React.ReactNode;
}

export const AccessGuardWrapper: React.FC<AccessGuardWrapperProps> = ({
  allowed,
  fallback = null,
  children,
}) => {
  if (!allowed) {
    return <>{fallback}</>;
  }
  return <>{children}</>;
};
