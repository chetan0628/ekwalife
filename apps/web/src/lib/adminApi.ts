import { buildDevAuthHeaders, DevAuthSession } from './devAuth';

export interface PendingOrganization {
  id: string;
  name: string;
  type: string;
  verification_status: string;
  serves_categories: string[];
  service_radius_km: number;
  is_demo: boolean;
}

export interface AdminCaseAttentionItem {
  case_id: string;
  category: string;
  status: string;
  dispatch_round: number;
  needs_human_review: boolean;
  created_at: string;
}

export interface AuditLogRow {
  id: string;
  actor_id: string;
  actor_role: string;
  action: string;
  target_type: string;
  target_id: string;
  created_at: string;
}

export interface AdminAggregateMetrics {
  total_reports: number;
  accepted_cases: number;
  acceptance_rate: number;
  avg_minutes_to_first_acceptance: number | null;
  avg_minutes_to_resolution: number | null;
  unresolved_cases: number;
}

const API_BASE = import.meta.env.VITE_API_BASE || '/api/v1';

export async function fetchAdminDashboard(session: DevAuthSession) {
  const headers = buildDevAuthHeaders(session);
  const [orgsRes, casesRes, logsRes, metricsRes] = await Promise.all([
    fetch(`${API_BASE}/admin/organizations/pending`, { headers }),
    fetch(`${API_BASE}/admin/cases/attention`, { headers }),
    fetch(`${API_BASE}/admin/audit-logs`, { headers }),
    fetch(`${API_BASE}/admin/metrics`, { headers }),
  ]);

  if (!orgsRes.ok || !casesRes.ok || !logsRes.ok || !metricsRes.ok) {
    throw new Error('Admin access denied or service unavailable.');
  }

  const orgs = (await orgsRes.json()) as { organizations: PendingOrganization[] };
  const cases = (await casesRes.json()) as {
    needsHumanReview: AdminCaseAttentionItem[];
    staleUnaccepted: AdminCaseAttentionItem[];
  };
  const logs = (await logsRes.json()) as { logs: AuditLogRow[] };
  const metrics = (await metricsRes.json()) as { metrics: AdminAggregateMetrics };

  return {
    pendingOrganizations: orgs.organizations ?? [],
    needsHumanReview: cases.needsHumanReview ?? [],
    staleUnaccepted: cases.staleUnaccepted ?? [],
    auditLogs: logs.logs ?? [],
    metrics: metrics.metrics,
  };
}

export async function submitVerificationDecision(
  session: DevAuthSession,
  orgId: string,
  payload: {
    document_reference: string;
    contact_verified: boolean;
    site_verified: boolean;
    notes?: string;
    decision: 'verified' | 'rejected' | 'suspended';
  },
): Promise<void> {
  const res = await fetch(`${API_BASE}/admin/organizations/${encodeURIComponent(orgId)}/verification`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...buildDevAuthHeaders(session),
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Could not record verification decision.');
  }
}
