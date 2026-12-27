import { FormEvent, useEffect, useState } from 'react';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Field } from '../components/ui/Field';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { useI18n } from '../i18n/I18nContext';
import {
  clearDevAuthSession,
  DevAuthSession,
  isDevAuthStubEnabled,
  loadDevAuthSession,
  saveDevAuthSession,
} from '../lib/devAuth';
import {
  fetchCaseDetail,
  fetchOfferedCases,
  ResponderCaseItem,
  respondToCaseOffer,
  updateCaseProgress,
} from '../lib/responderApi';

const PROGRESS_OPTIONS = [
  'en_route',
  'on_scene',
  'handed_over_to_vet',
  'closed_resolved',
  'closed_unresolved',
];

/**
 * Responder portal (/responder) with DEV-ONLY login stub, scoped offers list, and case detail.
 */
export function ResponderPage() {
  const { t } = useI18n();
  const stubEnabled = isDevAuthStubEnabled();

  const [session, setSession] = useState<DevAuthSession | null>(() =>
    stubEnabled ? loadDevAuthSession() : null,
  );
  const [actorId, setActorId] = useState('dev-responder-1');
  const [role, setRole] = useState('vet_hospital');
  const [organizationId, setOrganizationId] = useState('');

  const [cases, setCases] = useState<ResponderCaseItem[]>([]);
  const [selectedCase, setSelectedCase] = useState<ResponderCaseItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  async function refreshList(activeSession: DevAuthSession) {
    setError(null);
    try {
      const rows = await fetchOfferedCases(activeSession);
      setCases(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load cases.');
    }
  }

  useEffect(() => {
    if (session) {
      void refreshList(session);
    }
  }, [session]);

  if (!stubEnabled) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">{t.responder.title}</h1>
        <Alert variant="info">
          <p>{t.responder.stubDisabled}</p>
        </Alert>
      </div>
    );
  }

  function handleDevLogin(e: FormEvent) {
    e.preventDefault();
    const next: DevAuthSession = {
      actorId: actorId.trim(),
      role,
      organizationId: organizationId.trim(),
    };
    saveDevAuthSession(next);
    setSession(next);
  }

  async function handleSelectCase(caseId: string) {
    if (!session) return;
    setError(null);
    try {
      const detail = await fetchCaseDetail(session, caseId);
      setSelectedCase(detail);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load case.');
    }
  }

  async function handleRespond(caseId: string, action: 'accept' | 'decline') {
    if (!session) return;
    setError(null);
    setStatusMessage(null);
    try {
      await respondToCaseOffer(session, caseId, action);
      setStatusMessage(`Case ${action}ed.`);
      await refreshList(session);
      if (action === 'accept') {
        await handleSelectCase(caseId);
      } else {
        setSelectedCase(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.');
    }
  }

  async function handleProgress(caseId: string, stage: string) {
    if (!session) return;
    setError(null);
    setStatusMessage(null);
    try {
      await updateCaseProgress(session, caseId, stage);
      setStatusMessage(`Progress updated: ${stage}`);
      await handleSelectCase(caseId);
      await refreshList(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Progress update failed.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.responder.title}</h1>
        {session && (
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => void refreshList(session)}>
              {t.responder.refresh}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                clearDevAuthSession();
                setSession(null);
                setCases([]);
                setSelectedCase(null);
              }}
            >
              {t.responder.signOut}
            </Button>
          </div>
        )}
      </div>

      {!session ? (
        <Card padding="large">
          <form onSubmit={handleDevLogin} className="space-y-4">
            <h2 className="text-lg font-bold text-slate-900">{t.responder.devLoginTitle}</h2>
            <Field id="dev-actor" label={t.responder.actorLabel} required>
              <Input
                id="dev-actor"
                value={actorId}
                onChange={(e) => setActorId(e.target.value)}
                required
              />
            </Field>
            <Field id="dev-role" label={t.responder.roleLabel} required>
              <Select id="dev-role" value={role} onChange={(e) => setRole(e.target.value)}>
                <option value="vet_hospital">vet_hospital</option>
                <option value="animal_ambulance">animal_ambulance</option>
                <option value="ngo_rep">ngo_rep</option>
                <option value="rescuer">rescuer</option>
              </Select>
            </Field>
            <Field id="dev-org" label={t.responder.orgIdLabel} required>
              <Input
                id="dev-org"
                value={organizationId}
                placeholder="Paste verified organization UUID"
                onChange={(e) => setOrganizationId(e.target.value)}
                required
              />
            </Field>
            <Button type="submit" variant="primary" fullWidth>
              {t.responder.signIn}
            </Button>
          </form>
        </Card>
      ) : (
        <div className="space-y-4">
          {error && (
            <Alert variant="error">
              <p>{error}</p>
            </Alert>
          )}
          {statusMessage && (
            <Alert variant="success">
              <p>{statusMessage}</p>
            </Alert>
          )}

          {cases.length === 0 ? (
            <Alert variant="info">
              <p>{t.responder.noOffers}</p>
            </Alert>
          ) : (
            <div className="space-y-3">
              {cases.map((item) => (
                <Card key={item.case_id} className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">
                      {item.category} &middot; {item.approximate_distance_km} {t.responder.approxDistance}
                    </span>
                    <span className="text-xs font-semibold uppercase px-2 py-1 rounded bg-slate-100">
                      {item.offer_state}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">{item.short_description}</p>
                  <p className="text-xs text-slate-600">{item.approximate_area}</p>
                  <Button variant="secondary" onClick={() => void handleSelectCase(item.case_id)}>
                    View details
                  </Button>
                </Card>
              ))}
            </div>
          )}

          {selectedCase && (
            <Card padding="large" className="space-y-4 border-primary-600">
              <h2 className="text-lg font-bold text-slate-900">
                Case {selectedCase.case_id} ({selectedCase.offer_state})
              </h2>
              <p className="text-base text-slate-800">
                {selectedCase.description ?? selectedCase.short_description}
              </p>

              {selectedCase.offer_state === 'offered' && (
                <div className="flex gap-3">
                  <Button
                    variant="primary"
                    onClick={() => void handleRespond(selectedCase.case_id, 'accept')}
                  >
                    {t.responder.accept}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => void handleRespond(selectedCase.case_id, 'decline')}
                  >
                    {t.responder.decline}
                  </Button>
                </div>
              )}

              {selectedCase.offer_state === 'accepted' && (
                <div className="space-y-3">
                  <p className="text-sm">
                    <span className="font-semibold">{t.responder.exactLocation}</span>{' '}
                    {selectedCase.latitude}, {selectedCase.longitude}
                  </p>
                  {selectedCase.contact_phone && (
                    <p className="text-sm">
                      <span className="font-semibold">{t.responder.reporterPhone}</span>{' '}
                      <a href={`tel:${selectedCase.contact_phone}`} className="underline text-primary-700">
                        {selectedCase.contact_phone}
                      </a>
                    </p>
                  )}
                  <div className="space-y-2 pt-2">
                    <p className="text-sm font-semibold">{t.responder.progressTitle}</p>
                    <div className="flex flex-wrap gap-2">
                      {PROGRESS_OPTIONS.map((stage) => (
                        <Button
                          key={stage}
                          variant="secondary"
                          onClick={() => void handleProgress(selectedCase.case_id, stage)}
                        >
                          {stage.replace(/_/g, ' ')}
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
