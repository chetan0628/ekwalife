import { AnimalCategory, ReportFormValues } from './reportValidation';

export const DRAFT_STORAGE_KEY = 'ekwalife_report_draft_v1';

export interface ReportDraft {
  category: AnimalCategory | '';
  description: string;
  latitude: string;
  longitude: string;
  location_text: string;
}

/**
 * Saves the in-progress report draft to localStorage.
 * Intentionally EXCLUDES contact_phone so personal phone numbers are never stored locally.
 */
export function saveReportDraft(values: ReportFormValues): void {
  try {
    const draft: ReportDraft = {
      category: values.category,
      description: values.description,
      latitude: values.latitude,
      longitude: values.longitude,
      location_text: values.location_text,
    };
    window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage errors (e.g., private browsing quota) so reporting is never blocked.
  }
}

/**
 * Restores a previously saved report draft from localStorage, or null if none exists.
 */
export function loadReportDraft(): ReportDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<ReportDraft>;
    return {
      category: typeof parsed.category === 'string' ? (parsed.category as AnimalCategory | '') : '',
      description: typeof parsed.description === 'string' ? parsed.description : '',
      latitude: typeof parsed.latitude === 'string' ? parsed.latitude : '',
      longitude: typeof parsed.longitude === 'string' ? parsed.longitude : '',
      location_text: typeof parsed.location_text === 'string' ? parsed.location_text : '',
    };
  } catch {
    return null;
  }
}

/**
 * Clears any saved report draft (called after a successful submission).
 */
export function clearReportDraft(): void {
  try {
    window.localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}
