export type AnimalCategory =
  | 'dog_cat'
  | 'livestock'
  | 'bird'
  | 'wildlife'
  | 'exotic'
  | 'unknown';

export interface CategoryOption {
  value: AnimalCategory;
  label: string;
  hint: string;
}

export const CATEGORY_OPTIONS: CategoryOption[] = [
  {
    value: 'dog_cat',
    label: 'Dog or Cat',
    hint: 'Community or domestic dogs, cats, puppies, or kittens.',
  },
  {
    value: 'livestock',
    label: 'Livestock',
    hint: 'Cows, buffaloes, goats, sheep, horses, or donkeys.',
  },
  {
    value: 'bird',
    label: 'Bird',
    hint: 'Pigeons, kites, crows, owls, or other injured birds.',
  },
  {
    value: 'wildlife',
    label: 'Wildlife',
    hint: 'Wild animals follow a separate workflow and will be routed to authorized wildlife responders.',
  },
  {
    value: 'exotic',
    label: 'Exotic / Pet',
    hint: 'Rabbits, turtles, hamsters, or non-native companion animals.',
  },
  {
    value: 'unknown',
    label: 'Unknown / Not sure',
    hint: 'Use this if you cannot safely get close enough to tell.',
  },
];

export interface ReportFormValues {
  category: AnimalCategory | '';
  description: string;
  latitude: string;
  longitude: string;
  location_text: string;
  contact_phone: string;
}

export type ReportFieldErrors = Partial<Record<keyof ReportFormValues, string>>;

export interface ValidatedReportPayload {
  category: AnimalCategory;
  description: string;
  latitude: number;
  longitude: number;
  location_text?: string;
  contact_phone?: string;
}

const PHONE_ALLOWED_CHARS = /^\+?[\d\s-]+$/;
const VALID_CATEGORIES = new Set<string>(CATEGORY_OPTIONS.map((c) => c.value));

/**
 * Validates report form inputs using the same rules enforced by POST /api/v1/reports.
 */
export function validateReportForm(values: ReportFormValues): {
  errors: ReportFieldErrors;
  payload?: ValidatedReportPayload;
} {
  const errors: ReportFieldErrors = {};

  if (!values.category || !VALID_CATEGORIES.has(values.category)) {
    errors.category = 'Please choose an animal category.';
  }

  const trimmedDescription = values.description.trim();
  if (trimmedDescription.length === 0) {
    errors.description = 'Please describe the injury or situation.';
  } else if (trimmedDescription.length > 1000) {
    errors.description = 'Description must be at most 1000 characters.';
  }

  const latTrimmed = values.latitude.trim();
  const latNum = Number(latTrimmed);
  if (latTrimmed.length === 0 || Number.isNaN(latNum) || !Number.isFinite(latNum)) {
    errors.latitude = 'Please enter a valid latitude (-90 to 90).';
  } else if (latNum < -90 || latNum > 90) {
    errors.latitude = 'Latitude must be between -90 and 90.';
  }

  const lngTrimmed = values.longitude.trim();
  const lngNum = Number(lngTrimmed);
  if (lngTrimmed.length === 0 || Number.isNaN(lngNum) || !Number.isFinite(lngNum)) {
    errors.longitude = 'Please enter a valid longitude (-180 to 180).';
  } else if (lngNum < -180 || lngNum > 180) {
    errors.longitude = 'Longitude must be between -180 and 180.';
  }

  const trimmedLocationText = values.location_text.trim();
  if (trimmedLocationText.length > 200) {
    errors.location_text = 'Location landmark must be at most 200 characters.';
  }

  const trimmedPhone = values.contact_phone.trim();
  if (trimmedPhone.length > 0) {
    const digitsOnly = trimmedPhone.replace(/\D/g, '');
    if (!PHONE_ALLOWED_CHARS.test(trimmedPhone)) {
      errors.contact_phone =
        'Phone number may only contain digits, spaces, hyphens, and an optional leading +.';
    } else if (digitsOnly.length < 7 || digitsOnly.length > 15) {
      errors.contact_phone = 'Phone number must contain between 7 and 15 digits.';
    }
  }

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  const payload: ValidatedReportPayload = {
    category: values.category as AnimalCategory,
    description: trimmedDescription,
    latitude: latNum,
    longitude: lngNum,
    ...(trimmedLocationText.length > 0 ? { location_text: trimmedLocationText } : {}),
    ...(trimmedPhone.length > 0 ? { contact_phone: trimmedPhone } : {}),
  };

  return { errors: {}, payload };
}
