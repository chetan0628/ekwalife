import { lazy, Suspense, useState } from 'react';
import { useI18n } from '../i18n/I18nContext';
import { MapErrorBoundary } from './MapErrorBoundary';
import { Alert } from './ui/Alert';
import { Button } from './ui/Button';
import { Field } from './ui/Field';
import { Input } from './ui/Input';

const LocationMapPicker = lazy(() => import('./LocationMapPicker'));

export interface LocationPickerSectionProps {
  latitude: string;
  longitude: string;
  latitudeError?: string;
  longitudeError?: string;
  disabled?: boolean;
  onChangeLatitude: (value: string) => void;
  onChangeLongitude: (value: string) => void;
  onSelectFromMapOrGps: (coords: { latitude: number; longitude: number }) => void;
}

/**
 * Reusable location picker combining GPS geolocation, lazy-loaded map, and manual lat/lng fallback.
 */
export function LocationPickerSection({
  latitude,
  longitude,
  latitudeError,
  longitudeError,
  disabled = false,
  onChangeLatitude,
  onChangeLongitude,
  onSelectFromMapOrGps,
}: LocationPickerSectionProps) {
  const { t } = useI18n();
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [isLocating, setIsLocating] = useState(false);

  function handleUseMyLocation() {
    setGeoMessage(null);

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoMessage(t.report.geoUnsupported);
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        onSelectFromMapOrGps({
          latitude: Number(position.coords.latitude.toFixed(6)),
          longitude: Number(position.coords.longitude.toFixed(6)),
        });
        setGeoMessage(t.report.geoSuccess);
      },
      () => {
        setIsLocating(false);
        setGeoMessage(t.report.geoDenied);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  return (
    <div className="space-y-4 rounded-xl bg-stone-50 border border-slate-200 p-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{t.report.locationSectionTitle}</h2>
          <p className="text-sm text-slate-600">{t.report.locationSectionHint}</p>
        </div>
        <Button
          variant="secondary"
          onClick={handleUseMyLocation}
          disabled={isLocating || disabled}
        >
          {isLocating ? t.report.locating : t.report.useMyLocation}
        </Button>
      </div>

      {geoMessage && (
        <Alert variant="info">
          <p className="text-sm">{geoMessage}</p>
        </Alert>
      )}

      <MapErrorBoundary
        fallback={
          <Alert variant="info">
            <p className="text-sm">{t.report.mapTileError}</p>
          </Alert>
        }
      >
        <Suspense
          fallback={
            <div className="w-full h-64 rounded-xl border-2 border-slate-200 bg-slate-100 flex items-center justify-center text-sm text-slate-600">
              {t.report.mapLoading}
            </div>
          }
        >
          <LocationMapPicker
            latitude={latitude}
            longitude={longitude}
            onSelectLocation={onSelectFromMapOrGps}
            tileErrorText={t.report.mapTileError}
          />
        </Suspense>
      </MapErrorBoundary>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field
          id="latitude"
          label={t.report.latitudeLabel}
          required
          hint={t.report.latitudeHint}
          error={latitudeError}
        >
          <Input
            id="latitude"
            name="latitude"
            type="number"
            step="any"
            inputMode="decimal"
            value={latitude}
            hasError={Boolean(latitudeError)}
            placeholder="12.9716"
            onChange={(e) => onChangeLatitude(e.target.value)}
          />
        </Field>

        <Field
          id="longitude"
          label={t.report.longitudeLabel}
          required
          hint={t.report.longitudeHint}
          error={longitudeError}
        >
          <Input
            id="longitude"
            name="longitude"
            type="number"
            step="any"
            inputMode="decimal"
            value={longitude}
            hasError={Boolean(longitudeError)}
            placeholder="77.5946"
            onChange={(e) => onChangeLongitude(e.target.value)}
          />
        </Field>
      </div>
    </div>
  );
}
