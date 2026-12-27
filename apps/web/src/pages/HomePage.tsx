import { useNavigate } from 'react-router-dom';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useI18n } from '../i18n/I18nContext';

/**
 * Landing page introducing Ekwalife with clear actions and an honest early-stage notice.
 */
export function HomePage() {
  const navigate = useNavigate();
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <Alert variant="warning" title={t.home.noticeTitle}>
        <p>{t.home.noticeBody}</p>
      </Alert>

      <Card padding="large" className="space-y-6">
        <div className="space-y-3">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            {t.home.heroTitle}
          </h1>
          <p className="text-lg text-slate-700">{t.home.heroSubtitle}</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <Button
            variant="primary"
            className="sm:flex-1 text-lg py-4"
            onClick={() => navigate('/report')}
          >
            {t.home.ctaReport}
          </Button>
          <Button
            variant="secondary"
            className="sm:w-auto"
            onClick={() => navigate('/find-help')}
          >
            {t.home.ctaFindHelp}
          </Button>
        </div>
      </Card>

      <Card className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900">{t.home.howItWorksTitle}</h2>
        <ol className="space-y-3 text-base text-slate-700 list-decimal list-inside">
          <li>
            <span className="font-semibold text-slate-900">{t.home.step1Title}</span>{' '}
            {t.home.step1Body}
          </li>
          <li>
            <span className="font-semibold text-slate-900">{t.home.step2Title}</span>{' '}
            {t.home.step2BodyPrefix}{' '}
            <code className="text-sm bg-slate-100 px-1.5 py-0.5 rounded">submitted</code>.{' '}
            {t.home.step2BodySuffix}
          </li>
          <li>
            <span className="font-semibold text-slate-900">{t.home.step3Title}</span>{' '}
            {t.home.step3Body}
          </li>
        </ol>
      </Card>
    </div>
  );
}
