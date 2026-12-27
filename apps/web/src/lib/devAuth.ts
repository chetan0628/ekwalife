export interface DevAuthSession {
  actorId: string;
  role: string;
  organizationId: string;
}

const SESSION_KEY = 'ekwalife_dev_auth_v1';

export function isDevAuthStubEnabled(): boolean {
  return import.meta.env.VITE_DEV_AUTH_STUB === 'true';
}

export function loadDevAuthSession(): DevAuthSession | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DevAuthSession>;
    if (!parsed.actorId || !parsed.role) return null;
    return {
      actorId: parsed.actorId,
      role: parsed.role,
      organizationId: parsed.organizationId ?? '',
    };
  } catch {
    return null;
  }
}

export function saveDevAuthSession(session: DevAuthSession): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage errors.
  }
}

export function clearDevAuthSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function buildDevAuthHeaders(session: DevAuthSession | null): Record<string, string> {
  if (!session) return {};
  return {
    'x-dev-actor-id': session.actorId,
    'x-dev-role': session.role,
    ...(session.organizationId ? { 'x-dev-org-id': session.organizationId } : {}),
  };
}
