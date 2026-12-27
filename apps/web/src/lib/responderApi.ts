import { buildDevAuthHeaders, DevAuthSession } from './devAuth';

export interface ResponderCaseItem {
  case_id: string;
  category: string;
  short_description: string;
  approximate_distance_km: number;
  approximate_area: string;
  case_status: string;
  offer_state: string;
  offered_at: string;
  description?: string;
  latitude?: number;
  longitude?: number;
  contact_phone?: string | null;
}

const API_BASE = import.meta.env.VITE_API_BASE || '/api/v1';

export async function fetchOfferedCases(session: DevAuthSession): Promise<ResponderCaseItem[]> {
  const res = await fetch(`${API_BASE}/responder/cases/offered`, {
    headers: buildDevAuthHeaders(session),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Could not load offered cases.');
  }
  const data = (await res.json()) as { cases: ResponderCaseItem[] };
  return data.cases ?? [];
}

export async function fetchCaseDetail(
  session: DevAuthSession,
  caseId: string,
): Promise<ResponderCaseItem> {
  const res = await fetch(`${API_BASE}/responder/cases/${encodeURIComponent(caseId)}`, {
    headers: buildDevAuthHeaders(session),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Could not load case details.');
  }
  const data = (await res.json()) as { case: ResponderCaseItem };
  return data.case;
}

export async function respondToCaseOffer(
  session: DevAuthSession,
  caseId: string,
  action: 'accept' | 'decline',
): Promise<void> {
  const res = await fetch(`${API_BASE}/responder/cases/${encodeURIComponent(caseId)}/${action}`, {
    method: 'POST',
    headers: buildDevAuthHeaders(session),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `Could not ${action} case.`);
  }
}

export async function updateCaseProgress(
  session: DevAuthSession,
  caseId: string,
  stage: string,
): Promise<void> {
  const res = await fetch(`${API_BASE}/responder/cases/${encodeURIComponent(caseId)}/progress`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...buildDevAuthHeaders(session),
    },
    body: JSON.stringify({ stage }),
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || 'Could not update progress.');
  }
}
