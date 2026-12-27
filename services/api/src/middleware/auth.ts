import { NextFunction, Request, Response } from 'express';

export type UserRole =
  | 'public'
  | 'volunteer'
  | 'rescuer'
  | 'ambulance_operator'
  | 'vet_hospital'
  | 'ngo_rep'
  | 'city_coordinator'
  | 'super_admin';

export interface AuthContext {
  actorId: string;
  role: UserRole;
  organizationId: string | null;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

const VALID_ROLES = new Set<UserRole>([
  'public',
  'volunteer',
  'rescuer',
  'ambulance_operator',
  'vet_hospital',
  'ngo_rep',
  'city_coordinator',
  'super_admin',
]);

/**
 * Auth middleware skeleton that DENIES BY DEFAULT.
 * Only accepts dev headers when devAuthStub === true AND nodeEnv !== 'production'.
 */
export function createAuthMiddleware(options: { devAuthStub: boolean; nodeEnv: string }) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!options.devAuthStub || options.nodeEnv === 'production') {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    const actorId = req.header('x-dev-actor-id')?.trim();
    const role = req.header('x-dev-role')?.trim() as UserRole | undefined;
    const organizationId = req.header('x-dev-org-id')?.trim() || null;

    if (!actorId || !role || !VALID_ROLES.has(role)) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    req.auth = { actorId, role, organizationId };
    next();
  };
}

/**
 * Role guard middleware: denies unless req.auth.role is in allowedRoles.
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    if (!allowedRoles.includes(req.auth.role)) {
      res.status(403).json({ error: 'Forbidden: insufficient role permissions.' });
      return;
    }

    next();
  };
}

/**
 * Organization scope guard: ensures responder requests carry a valid organizationId.
 */
export function requireOrganizationScope() {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    if (!req.auth.organizationId) {
      res.status(403).json({ error: 'Forbidden: organization scope is required.' });
      return;
    }

    next();
  };
}
