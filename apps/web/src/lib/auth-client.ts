/**
 * Client-side authentication utilities
 */

export interface Operator {
  id: string;
  name: string;
  email: string;
  role: string;
  siteId: string;
  online: boolean;
}

/**
 * Get auth token from localStorage
 */
export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('auth-token');
}

/**
 * Get current operator from localStorage
 */
export function getCurrentOperator(): Operator | null {
  if (typeof window === 'undefined') return null;
  const operatorStr = localStorage.getItem('operator');
  if (!operatorStr) return null;
  try {
    return JSON.parse(operatorStr);
  } catch {
    return null;
  }
}

/**
 * Set auth token and operator
 */
export function setAuth(token: string, operator: Operator): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('auth-token', token);
  localStorage.setItem('operator', JSON.stringify(operator));
}

/**
 * Clear auth data
 */
export function clearAuth(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('auth-token');
  localStorage.removeItem('operator');
}

/**
 * Check if user is authenticated
 */
export function isAuthenticated(): boolean {
  return getAuthToken() !== null;
}

/**
 * Get auth headers for API requests
 */
export function getAuthHeaders(): HeadersInit {
  const token = getAuthToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}





