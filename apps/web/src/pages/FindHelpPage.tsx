import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LocationPickerSection } from '../components/LocationPickerSection';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Field } from '../components/ui/Field';
import { Select } from '../components/ui/Select';
import { useI18n } from '../i18n/I18nContext';
import { fetchNearbyResponders, NearbyOrganizationItem } from '../lib/directoryApi';
import { AnimalCategory, CATEGORY_OPTIONS } from '../lib/reportValidation';

/**
 * Find Help page: queries verified nearby organizations and shows static first-aid safety tips.
 */
export function FindHelpPage() {
  const navigate = useNavigate();
  const { t } = useI18n();

  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [latError, setLatError] = useState<string | undefined>();
  const [lngError, setLngError] = useState<string | undefined>();
  const [category, setCategory] = useState<AnimalCategory | ''>('');
  const [isSearching, setIsSearching] = useState(false);

  const [results, setResults] = useState<NearbyOrganizationItem[] | null>(null);
  const [emptyMessage, setEmptyMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setEmptyMessage(null);

    const latNum = Number(latitude.trim());
    const lngNum = Number(longitude.trim());
    let hasErr = false;

    if (latitude.trim() === '' || !Number.isFinite(latNum) || latNum < -90 || latNum > 90) {
      setLatError('Latitude must be between -90 and 90.');
      hasErr = true;
    } else {
      setLatError(undefined);
    }

    if (longitude.trim() === '' || !Number.isFinite(lngNum) || lngNum < -180 || lngNum > 180) {
      setLngError('Longitude must be between -180 and 180.');
      hasErr = true;
    } else {
      setLngError(undefined);
    }

    if (hasErr) return;

    setIsSearching(true);
    const res = await fetchNearbyResponders({
      latitude: latNum,
      longitude: lngNum,
      category: category || undefined,
    });
    setIsSearching(false);

    if (res.kind === 'error') {
      setResults(null);
      setErrorMessage(res.message);
      return;
    }

    setResults(res.results);
    setEmptyMessage(res.message);
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.findHelp.title}</h1>
        <p className="text-base text-slate-700">{t.findHelp.subtitle}</p>
      </div>

      <Card padding="large">
        <form onSubmit={handleSearch} noValidate className="space-y-5">
          <h2 className="text-lg font-bold text-slate-900">{t.findHelp.searchTitle}</h2>

          <LocationPickerSection
            latitude={latitude}
            longitude={longitude}
            latitudeError={latError}
            longitudeError={lngError}
            disabled={isSearching}
            onChangeLatitude={(val) => {
              setLatitude(val);
              setLatError(undefined);
            }}
            onChangeLongitude={(val) => {
              setLongitude(val);
              setLngError(undefined);
            }}
            onSelectFromMapOrGps={(coords) => {
              setLatitude(String(coords.latitude));
              setLongitude(String(coords.longitude));
              setLatError(undefined);
              setLngError(undefined);
            }}
          />

          <Field id="find-category" label={t.report.categoryLabel}>
            <Select
              id="find-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as AnimalCategory | '')}
            >
              <option value="">{t.findHelp.allCategories}</option>
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t.report.categories[option.value].label}
                </option>
              ))}
            </Select>
          </Field>

          <Button type="submit" variant="primary" fullWidth disabled={isSearching}>
            {isSearching ? t.findHelp.searching : t.findHelp.searchButton}
          </Button>
        </form>
      </Card>

      {errorMessage && (
        <Alert variant="error">
          <p>{errorMessage}</p>
        </Alert>
      )}

      {results && results.length === 0 && emptyMessage && (
        <Alert variant="info">
          <p>{emptyMessage}</p>
        </Alert>
      )}

      {results && results.length > 0 && (
        <div className="space-y-3">
          {results.map((org) => (
            <Card key={org.id} className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-slate-900">{org.name}</h3>
                {org.is_demo && (
                  <span className="inline-block rounded-full bg-amber-100 border border-amber-400 px-2.5 py-0.5 text-xs font-bold text-amber-950">
                    {t.findHelp.demoBadge}
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-700">
                <span className="font-semibold">{org.type.replace(/_/g, ' ')}</span> &middot;{' '}
                {org.distance_km} {t.findHelp.distanceSuffix}
              </p>
              <p className="text-sm text-slate-600">
                {org.serves_categories.map((cat) => t.report.categories[cat].label).join(', ')}
              </p>
              {org.public_phone ? (
                <a
                  href={`tel:${org.public_phone}`}
                  className="inline-flex items-center justify-center rounded-xl bg-primary-600 text-white px-4 py-2.5 min-h-[44px] font-semibold hover:bg-primary-700"
                >
                  {t.findHelp.callButton}: {org.public_phone}
                </a>
              ) : (
                <p className="text-sm text-slate-500">{t.findHelp.noPhone}</p>
              )}
            </Card>
          ))}
        </div>
      )}

      <Card className="space-y-4">
        <h2 className="text-xl font-bold text-slate-900">{t.findHelp.whatToDoTitle}</h2>
        <ul className="space-y-3 text-base text-slate-700 list-disc list-inside">
          <li>
            <span className="font-semibold text-slate-900">{t.findHelp.tip1Title}</span>{' '}
            {t.findHelp.tip1Body}
          </li>
          <li>
            <span className="font-semibold text-slate-900">{t.findHelp.tip2Title}</span>{' '}
            {t.findHelp.tip2Body}
          </li>
          <li>
            <span className="font-semibold text-slate-900">{t.findHelp.tip3Title}</span>{' '}
            {t.findHelp.tip3Body}
          </li>
          <li>
            <span className="font-semibold text-slate-900">{t.findHelp.tip4Title}</span>{' '}
            {t.findHelp.tip4Body}
          </li>
        </ul>
      </Card>

      <div>
        <Button variant="primary" onClick={() => navigate('/report')}>
          {t.findHelp.ctaReport}
        </Button>
      </div>
    </div>
  );
}
