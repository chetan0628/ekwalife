import { FormEvent, useEffect, useState } from 'react';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Field } from '../components/ui/Field';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import {
  AdminAggregateMetrics,
  AdminCaseAttentionItem,
  AuditLogRow,
  fetchAdminDashboard,
  PendingOrganization,
  submitVerificationDecision,
} from '../lib/adminApi';
import {
  clearDevAuthSession,
  DevAuthSession,
  isDevAuthStubEnabled,
  loadDevAuthSession,
  saveDevAuthSession,
} from '../lib/devAuth';

/**
 * Admin & City Coordinator dashboard (/admin), role-gated via the dev auth stub.
 */
export function AdminPage() {
  const stubEnabled = isDevAuthStubEnabled();
  const [session, setSession] = useState<DevAuthSession | null>(() =>
    stubEnabled ? loadDevAuthSession() : null,
  );
  const [actorId, setActorId] = useState('dev-coordinator-1');
  const [role, setRole] = useState('city_coordinator');

  const [pendingOrgs, setPendingOrgs] = useState<PendingOrganization[]>([]);
  const [needsReview, setNeedsReview] = useState<AdminCaseAttentionItem[]>([]);
  const [staleCases, setStaleCases] = useState<AdminCaseAttentionItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [metrics, setMetrics] = useState<AdminAggregateMetrics | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Verification checklist form state per selected org
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [docRef, setDocRef] = useState('');
  const [contactVerified, setContactVerified] = useState(false);
  const [siteVerified, setSiteVerified] = useState(false);

  async function loadAll(active: DevAuthSession) {
    setError(null);
    try {
      const data = await fetchAdminDashboard(active);
      setPendingOrgs(data.pendingOrganizations);
      setNeedsReview(data.needsHumanReview);
      setStaleCases(data.staleUnaccepted);
      setAuditLogs(data.auditLogs);
      setMetrics(data.metrics);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin dashboard.');
    }
  }

  useEffect(() => {
    if (session) {
      void loadAll(session);
    }
  }, [session]);

  if (!stubEnabled) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
        <Alert variant="info">
          <p>Admin authentication is not enabled in this environment.</p>
        </Alert>
      </div>
    );
  }

  function handleDevLogin(e: FormEvent) {
    e.preventDefault();
    const next: DevAuthSession = { actorId: actorId.trim(), role, organizationId: '' };
    saveDevAuthSession(next);
    setSession(next);
  }

  async function handleDecision(decision: 'verified' | 'rejected' | 'suspended') {
    if (!session || !selectedOrgId) return;
    setError(null);
    try {
      await submitVerificationDecision(session, selectedOrgId, {
        document_reference: docRef,
        contact_verified: contactVerified,
        site_verified: siteVerified,
        decision,
      });
      setSelectedOrgId(null);
      setDocRef('');
      setContactVerified(false);
      setSiteVerified(false);
      await loadAll(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Decision failed.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Admin Dashboard</h1>
        {session && (
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => void loadAll(session)}>
              Refresh
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                clearDevAuthSession();
                setSession(null);
              }}
            >
              Sign out
            </Button>
          </div>
        )}
      </div>

      {!session ? (
        <Card padding="large">
          <form onSubmit={handleDevLogin} className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">DEV-ONLY Admin Login</h2>
            <Field id="admin-actor" label="Actor ID" required>
              <Input
                id="admin-actor"
                value={actorId}
                onChange={(e) => setActorId(e.target.value)}
                required
              />
            </Field>
            <Field id="admin-role" label="Role" required>
              <Select id="admin-role" value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="city_coordinator">city_coordinator</option>
                <option value="super_admin">super_admin</option>
              </Select>
            </Field>
            <Button type="submit" variant="primary" fullWidth>
              Sign in (Dev Stub)
            </Button>
          </form>
        </Card>
      ) : (
        <div className="space-y-6">
          {error && (
            <Alert variant="error">
              <p>{error}</p>
            </Alert>
          )}

          {metrics && (
            <Card className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">Aggregate Metrics (No PII)</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                <div className="rounded-lg bg-stone-50 p-3 border">
                  <p className="text-slate-600">Total Reports</p>
                  <p className="text-xl font-bold">{metrics.total_reports}</p>
                </div>
                <div className="rounded-lg bg-stone-50 p-3 border">
                  <p className="text-slate-600">Acceptance Rate</p>
                  <p className="text-xl font-bold">{Math.round(metrics.acceptance_rate * 100)}%</p>
                </div>
                <div className="rounded-lg bg-stone-50 p-3 border">
                  <p className="text-slate-600">Unresolved Cases</p>
                  <p className="text-xl font-bold">{metrics.unresolved_cases}</p>
                </div>
                <div className="rounded-lg bg-stone-50 p-3 border">
                  <p className="text-slate-600">Avg Mins to Accept</p>
                  <p className="text-xl font-bold">
                    {metrics.avg_minutes_to_first_acceptance ?? 'N/A'}
                  </p>
                </div>
                <div className="rounded-lg bg-stone-50 p-3 border">
                  <p className="text-slate-600">Avg Mins to Resolve</p>
                  <p className="text-xl font-bold">{metrics.avg_minutes_to_resolution ?? 'N/A'}</p>
                </div>
              </div>
            </Card>
          )}

          <Card className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Pending Organizations</h2>
            {pendingOrgs.length === 0 ? (
              <p className="text-sm text-slate-600">No pending organizations.</p>
            ) : (
              pendingOrgs.map((org) => (
                <div key={org.id} className="border rounded-xl p-3 flex justify-between items-center">
                  <div>
                    <p className="font-semibold">{org.name}</p>
                    <p className="text-xs text-slate-600">{org.type}</p>
                  </div>
                  <Button variant="secondary" onClick={() => setSelectedOrgId(org.id)}>
                    Review checklist
                  </Button>
                </div>
              ))
            )}

            {selectedOrgId && (
              <div className="border-t pt-4 space-y-3">
                <Field id="doc-ref" label="Document Reference" required>
                  <Input id="doc-ref" value={docRef} onChange={(e) => setDocRef(e.target.value)} />
                </Field>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={contactVerified}
                    onChange={(e) => setContactVerified(e.target.checked)}
                  />
                  Contact verified
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={siteVerified}
                    onChange={(e) => setSiteVerified(e.target.checked)}
                  />
                  Site verified
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" onClick={() => void handleDecision('verified')}>
                    Verify
                  </Button>
                  <Button variant="secondary" onClick={() => void handleDecision('rejected')}>
                    Reject
                  </Button>
                  <Button variant="ghost" onClick={() => void handleDecision('suspended')}>
                    Suspend
                  </Button>
                </div>
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">
              Cases Needing Human Review ({needsReview.length}) & Stale Unaccepted ({staleCases.length})
            </h2>
            {needsReview.length === 0 && staleCases.length === 0 ? (
              <p className="text-sm text-slate-600">No escalated or stale cases.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {needsReview.map((c) => (
                  <li key={`rev-${c.case_id}`} className="border rounded p-2">
                    <span className="font-semibold">Needs Review:</span> {c.case_id} ({c.category},
                    round {c.dispatch_round})
                  </li>
                ))}
                {staleCases.map((c) => (
                  <li key={`stale-${c.case_id}`} className="border rounded p-2">
                    <span className="font-semibold">Stale:</span> {c.case_id} ({c.category},{' '}
                    {c.status})
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Recent Audit Logs</h2>
            {auditLogs.length === 0 ? (
              <p className="text-sm text-slate-600">No audit entries yet.</p>
            ) : (
              <ul className="space-y-1 text-xs font-mono">
                {auditLogs.map((log) => (
                  <li key={log.id} className="border-b py-1">
                    {log.created_at} | {log.actor_role} ({log.actor_id}) | {log.action} |{' '}
                    {log.target_type}:{log.target_id}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
