import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { useI18n } from '../i18n/I18nContext';

/**
 * Friendly 404 page for unknown routes.
 */
export function NotFoundPage() {
  const navigate = useNavigate();
  const { t } = useI18n();

  return (
    <Card padding="large" className="space-y-4 text-center">
      <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.notFound.title}</h1>
      <p className="text-base text-slate-700">{t.notFound.body}</p>
      <div className="flex flex-wrap justify-center gap-3 pt-2">
        <Button variant="primary" onClick={() => navigate('/report')}>
          {t.notFound.ctaReport}
        </Button>
        <Button variant="secondary" onClick={() => navigate('/')}>
          {t.notFound.ctaHome}
        </Button>
      </div>
    </Card>
  );
}
