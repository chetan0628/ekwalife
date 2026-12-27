import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Field } from '../components/ui/Field';
import { Input } from '../components/ui/Input';
import { useI18n } from '../i18n/I18nContext';
import { TrackReportSummary, trackReportStatus } from '../lib/trackApi';

/**
 * Public case tracking page using Report ID + tracking code.
 * Displays only honest status without responder PII.
 */
export function TrackPage() {
  const navigate = useNavigate();
  const { t } = useI18n();

  const [reportId, setReportId] = useState('');
  const [trackingCode, setTrackingCode] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<TrackReportSummary | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(null);
    setErrorMessage(null);

    if (!reportId.trim() || !trackingCode.trim()) {
      setErrorMessage(t.track.missingFields);
      return;
    }

    setIsLoading(true);
    const res = await trackReportStatus(reportId, trackingCode);
    setIsLoading(false);

    if (res.kind === 'ok') {
      setResult(res.data);
      return;
    }

    setErrorMessage(res.message);
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.track.title}</h1>
        <p className="text-base text-slate-700">{t.track.subtitle}</p>
      </div>

      <Card padding="large">
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Field id="track-report-id" label={t.track.reportIdLabel} required>
            <Input
              id="track-report-id"
              value={reportId}
              placeholder="11111111-1111-4111-8111-111111111111"
              onChange={(e) => setReportId(e.target.value)}
            />
          </Field>

          <Field id="track-code" label={t.track.trackingCodeLabel} required>
            <Input
              id="track-code"
              value={trackingCode}
              placeholder="A1B2C3D4E5"
              onChange={(e) => setTrackingCode(e.target.value)}
            />
          </Field>

          <Button type="submit" variant="primary" fullWidth disabled={isLoading}>
            {isLoading ? t.track.checking : t.track.checkButton}
          </Button>
        </form>
      </Card>

      {errorMessage && (
        <Alert variant="error">
          <p>{errorMessage}</p>
        </Alert>
      )}

      {result && (
        <Alert variant={result.responder_accepted ? 'success' : 'info'} title={result.status}>
          <p className="font-semibold">{result.summary}</p>
          <p className="text-sm">
            {result.responder_accepted ? t.track.responderAcceptedYes : t.track.responderAcceptedNo}
          </p>
          <p className="text-xs">
            {t.track.lastUpdatedLabel} {result.last_updated_at}
          </p>
        </Alert>
      )}

      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => navigate('/report')}>
          {t.track.ctaSubmit}
        </Button>
        <Button variant="ghost" onClick={() => navigate('/')}>
          {t.track.ctaHome}
        </Button>
      </div>
    </div>
  );
}
