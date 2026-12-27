import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { LocationPickerSection } from '../components/LocationPickerSection';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Field } from '../components/ui/Field';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Textarea } from '../components/ui/Textarea';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useI18n } from '../i18n/I18nContext';
import {
  ApiValidationDetail,
  ReportSuccessResponse,
  submitEmergencyReport,
  uploadReportImages,
} from '../lib/reportApi';
import { clearReportDraft, loadReportDraft, saveReportDraft } from '../lib/reportDraft';
import {
  AnimalCategory,
  CATEGORY_OPTIONS,
  ReportFieldErrors,
  ReportFormValues,
  validateReportForm,
} from '../lib/reportValidation';

const MAX_PHOTOS = 3;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

interface SelectedPhoto {
  file: File;
  previewUrl: string;
}

const EMPTY_VALUES: ReportFormValues = {
  category: '',
  description: '',
  latitude: '',
  longitude: '',
  location_text: '',
  contact_phone: '',
};

function getInitialValues(): ReportFormValues {
  const draft = loadReportDraft();
  if (!draft) return EMPTY_VALUES;
  return {
    ...EMPTY_VALUES,
    ...draft,
    contact_phone: '',
  };
}

/**
 * Core emergency report submission screen.
 * Works even if browser geolocation, map tiles, photo uploads, or offline draft storage fail.
 */
export function ReportPage() {
  const { lang, t } = useI18n();
  const isOnline = useOnlineStatus();

  const [values, setValues] = useState<ReportFormValues>(getInitialValues);
  const [fieldErrors, setFieldErrors] = useState<ReportFieldErrors>({});
  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoUploadStatus, setPhotoUploadStatus] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [successResult, setSuccessResult] = useState<ReportSuccessResponse | null>(null);
  const [apiErrorBanner, setApiErrorBanner] = useState<{
    title: string;
    message: string;
    details?: ApiValidationDetail[];
  } | null>(null);

  // Persist non-sensitive form draft whenever values change (never stores contact_phone).
  useEffect(() => {
    const hasContent =
      values.category !== '' ||
      values.description !== '' ||
      values.latitude !== '' ||
      values.longitude !== '' ||
      values.location_text !== '';

    if (hasContent) {
      saveReportDraft(values);
    }
  }, [values]);

  // Revoke object URLs on unmount to avoid memory leaks.
  useEffect(() => {
    return () => {
      for (const item of photos) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, [photos]);

  const selectedCategoryMeta = values.category
    ? t.report.categories[values.category]
    : undefined;

  function updateField<K extends keyof ReportFormValues>(field: K, value: ReportFormValues[K]) {
    setValues((prev) => ({ ...prev, [field]: value }));
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handlePhotoChange(event: ChangeEvent<HTMLInputElement>) {
    setPhotoError(null);
    const selected = Array.from(event.target.files ?? []);
    if (selected.length === 0) return;

    if (photos.length + selected.length > MAX_PHOTOS) {
      setPhotoError(t.report.photosTooMany);
      event.target.value = '';
      return;
    }

    const nextPhotos: SelectedPhoto[] = [];
    for (const file of selected) {
      if (!ALLOWED_MIME_TYPES.has(file.type) || file.size === 0 || file.size > MAX_PHOTO_BYTES) {
        setPhotoError(`${file.name} ${t.report.photosInvalidFile}`);
        event.target.value = '';
        return;
      }
      const previewUrl =
        typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : '';
      nextPhotos.push({ file, previewUrl });
    }

    setPhotos((prev) => [...prev, ...nextPhotos]);
    event.target.value = '';
  }

  function removePhoto(index: number) {
    setPhotos((prev) => {
      const target = prev[index];
      if (target?.previewUrl && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((_, idx) => idx !== index);
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSuccessResult(null);
    setApiErrorBanner(null);
    setPhotoUploadStatus(null);

    const { errors, payload } = validateReportForm(values);
    if (!payload) {
      setFieldErrors(errors);
      return;
    }

    setIsSubmitting(true);
    const result = await submitEmergencyReport(payload);

    if (result.kind !== 'success') {
      setIsSubmitting(false);

      if (result.kind === 'validation_error') {
        setApiErrorBanner({
          title: t.report.validationBannerTitle,
          message: t.report.validationBannerMessage,
          details: result.details,
        });
        return;
      }

      if (result.kind === 'service_unavailable') {
        setApiErrorBanner({
          title: t.report.serviceUnavailableTitle,
          message: result.message,
        });
        return;
      }

      setApiErrorBanner({
        title: t.report.networkErrorTitle,
        message: result.message,
      });
      return;
    }

    // Report is saved! Clear draft immediately.
    clearReportDraft();
    setSuccessResult(result.data);
    setValues(EMPTY_VALUES);
    setFieldErrors({});

    // Attempt optional photo upload independently; failure never rolls back the report.
    if (photos.length > 0 && result.data.upload_token) {
      const uploadRes = await uploadReportImages(
        result.data.id,
        result.data.upload_token,
        photos.map((p) => p.file),
      );
      if (uploadRes.kind === 'success') {
        setPhotoUploadStatus(`${t.report.photosUploadedNote} ${uploadRes.uploaded}`);
        setPhotos([]);
      } else {
        setPhotoUploadStatus(`${t.report.photosFailedNote} ${uploadRes.message}`);
      }
    }

    setIsSubmitting(false);
  }

  const descriptionLength = values.description.length;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.report.title}</h1>
        <p className="text-base text-slate-700">{t.report.subtitle}</p>
      </div>

      {!isOnline && (
        <Alert variant="warning">
          <p className="font-semibold">{t.report.offlineBanner}</p>
        </Alert>
      )}

      {successResult && (
        <Alert variant="success" title={t.report.successTitle}>
          <p className="font-semibold">{successResult.message}</p>
          {lang === 'kn' && t.report.successTranslatedNote && (
            <p className="text-sm">{t.report.successTranslatedNote}</p>
          )}
          <p className="text-sm">
            {t.report.reportIdLabel}{' '}
            <code className="bg-white px-1.5 py-0.5 rounded border">{successResult.id}</code> |{' '}
            {t.report.statusLabel}{' '}
            <code className="bg-white px-1.5 py-0.5 rounded border">{successResult.status}</code>
          </p>
          {successResult.tracking_code && (
            <div className="mt-2 rounded-lg bg-white border border-primary-600 p-3 text-slate-900">
              <p className="font-bold text-sm">{t.report.trackingCodeTitle}:</p>
              <p className="text-lg font-mono font-bold tracking-wider">
                {successResult.tracking_code}
              </p>
              <p className="text-xs text-slate-700">{t.report.trackingCodeWarning}</p>
            </div>
          )}
          {photoUploadStatus && <p className="text-sm font-medium mt-2">{photoUploadStatus}</p>}
          {successResult.warnings.length > 0 && (
            <ul className="list-disc list-inside text-sm mt-2">
              {successResult.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}

      {apiErrorBanner && (
        <Alert variant="error" title={apiErrorBanner.title}>
          <p>{apiErrorBanner.message}</p>
          {apiErrorBanner.details && apiErrorBanner.details.length > 0 && (
            <ul className="list-disc list-inside text-sm mt-1">
              {apiErrorBanner.details.map((detail, idx) => (
                <li key={`${detail.field}-${idx}`}>
                  <span className="font-semibold">{detail.field}:</span> {detail.reason}
                </li>
              ))}
            </ul>
          )}
        </Alert>
      )}

      <Card padding="large">
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          <Field
            id="category"
            label={t.report.categoryLabel}
            required
            hint={selectedCategoryMeta ? selectedCategoryMeta.hint : t.report.categoryDefaultHint}
            error={fieldErrors.category}
          >
            <Select
              id="category"
              name="category"
              value={values.category}
              hasError={Boolean(fieldErrors.category)}
              aria-describedby={fieldErrors.category ? 'category-error' : 'category-hint'}
              onChange={(e) => updateField('category', e.target.value as AnimalCategory | '')}
            >
              <option value="">{t.report.categoryPlaceholder}</option>
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {t.report.categories[option.value].label}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            id="description"
            label={t.report.descriptionLabel}
            required
            hint={t.report.descriptionHint}
            error={fieldErrors.description}
          >
            <Textarea
              id="description"
              name="description"
              rows={4}
              value={values.description}
              hasError={Boolean(fieldErrors.description)}
              placeholder={t.report.descriptionPlaceholder}
              aria-describedby={fieldErrors.description ? 'description-error' : 'description-hint'}
              onChange={(e) => updateField('description', e.target.value)}
            />
            <div className="flex justify-end">
              <span
                className={[
                  'text-sm font-medium',
                  descriptionLength > 1000 ? 'text-red-700' : 'text-slate-600',
                ].join(' ')}
              >
                {descriptionLength} / 1000
              </span>
            </div>
          </Field>

          <LocationPickerSection
            latitude={values.latitude}
            longitude={values.longitude}
            latitudeError={fieldErrors.latitude}
            longitudeError={fieldErrors.longitude}
            disabled={isSubmitting}
            onChangeLatitude={(val) => updateField('latitude', val)}
            onChangeLongitude={(val) => updateField('longitude', val)}
            onSelectFromMapOrGps={(coords) => {
              setValues((prev) => ({
                ...prev,
                latitude: String(coords.latitude),
                longitude: String(coords.longitude),
              }));
              setFieldErrors((prev) => {
                const next = { ...prev };
                delete next.latitude;
                delete next.longitude;
                return next;
              });
            }}
          />

          <Field
            id="location_text"
            label={t.report.locationTextLabel}
            hint={t.report.locationTextHint}
            error={fieldErrors.location_text}
          >
            <Input
              id="location_text"
              name="location_text"
              type="text"
              maxLength={200}
              value={values.location_text}
              hasError={Boolean(fieldErrors.location_text)}
              placeholder={t.report.locationTextPlaceholder}
              onChange={(e) => updateField('location_text', e.target.value)}
            />
          </Field>

          <Field
            id="photos"
            label={t.report.photosLabel}
            hint={t.report.photosHint}
            error={photoError ?? undefined}
          >
            <input
              id="photos"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              disabled={isSubmitting || photos.length >= MAX_PHOTOS}
              onChange={handlePhotoChange}
              className="block w-full text-sm text-slate-700 file:mr-3 file:rounded-xl file:border-0 file:bg-primary-100 file:px-4 file:py-2.5 file:font-semibold file:text-primary-800 hover:file:bg-primary-200"
            />
            {photos.length > 0 && (
              <div className="grid grid-cols-3 gap-3 pt-2">
                {photos.map((photo, idx) => (
                  <div
                    key={`${photo.file.name}-${idx}`}
                    className="rounded-lg border border-slate-200 bg-white p-1.5 space-y-1"
                  >
                    {photo.previewUrl && (
                      <img
                        src={photo.previewUrl}
                        alt={`Selected preview ${idx + 1}`}
                        className="w-full h-20 object-cover rounded"
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => removePhoto(idx)}
                      className="w-full text-xs font-semibold text-red-700 hover:underline py-1"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Field>

          <Field
            id="contact_phone"
            label={t.report.phoneLabel}
            hint={t.report.phoneHint}
            error={fieldErrors.contact_phone}
          >
            <Input
              id="contact_phone"
              name="contact_phone"
              type="tel"
              inputMode="tel"
              value={values.contact_phone}
              hasError={Boolean(fieldErrors.contact_phone)}
              placeholder="+91 98765 43210"
              onChange={(e) => updateField('contact_phone', e.target.value)}
            />
          </Field>

          <Button type="submit" variant="primary" fullWidth disabled={isSubmitting}>
            {isSubmitting ? t.report.submitting : t.report.submit}
          </Button>
        </form>
      </Card>
    </div>
  );
}
