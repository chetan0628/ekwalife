import { ValidatedReportPayload } from './reportValidation';

export interface ReportSuccessResponse {
  id: string;
  status: string;
  message: string;
  warnings: string[];
  upload_token?: string;
  tracking_code?: string;
}

export interface ApiValidationDetail {
  field: string;
  reason: string;
}

export type SubmitReportResult =
  | { kind: 'success'; data: ReportSuccessResponse }
  | { kind: 'validation_error'; details: ApiValidationDetail[] }
  | { kind: 'service_unavailable'; message: string }
  | { kind: 'network_error'; message: string };

const API_BASE = import.meta.env.VITE_API_BASE || '/api/v1';

/**
 * Submits a validated emergency report to POST /api/v1/reports.
 * Never logs personal data such as contact_phone.
 */
export async function submitEmergencyReport(
  payload: ValidatedReportPayload,
): Promise<SubmitReportResult> {
  let response: Response;

  try {
    response = await fetch(`${API_BASE}/reports`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    return {
      kind: 'network_error',
      message:
        'Could not reach the server. Check your internet connection and try again, or call a local veterinary hospital or animal helpline directly.',
    };
  }

  if (response.status === 201) {
    const data = (await response.json()) as ReportSuccessResponse;
    return { kind: 'success', data };
  }

  if (response.status === 400) {
    try {
      const body = (await response.json()) as { details?: ApiValidationDetail[] };
      return {
        kind: 'validation_error',
        details: Array.isArray(body.details) ? body.details : [],
      };
    } catch {
      return {
        kind: 'validation_error',
        details: [{ field: 'form', reason: 'Please check your entries and try again.' }],
      };
    }
  }

  if (response.status === 503) {
    try {
      const body = (await response.json()) as { error?: string };
      return {
        kind: 'service_unavailable',
        message:
          body.error ||
          'The service is temporarily unavailable. Please try again shortly, or call a local veterinary hospital or animal helpline directly.',
      };
    } catch {
      return {
        kind: 'service_unavailable',
        message:
          'The service is temporarily unavailable. Please try again shortly, or call a local veterinary hospital or animal helpline directly.',
      };
    }
  }

  return {
    kind: 'service_unavailable',
    message:
      'We could not save your report right now. Please try again shortly, or call a local veterinary hospital or animal helpline directly.',
  };
}

export type UploadImagesResult =
  | { kind: 'success'; uploaded: number }
  | { kind: 'error'; message: string };

/**
 * Uploads up to 3 JPEG/PNG/WebP photos for an already-saved report using its one-time token.
 */
export async function uploadReportImages(
  reportId: string,
  uploadToken: string,
  files: File[],
): Promise<UploadImagesResult> {
  const formData = new FormData();
  for (const file of files) {
    formData.append('images', file);
  }

  try {
    const response = await fetch(`${API_BASE}/reports/${encodeURIComponent(reportId)}/images`, {
      method: 'POST',
      headers: {
        'x-upload-token': uploadToken,
      },
      body: formData,
    });

    if (response.status === 201) {
      const data = (await response.json()) as { uploaded?: number };
      return { kind: 'success', uploaded: data.uploaded ?? files.length };
    }

    const body = (await response.json().catch(() => ({}))) as { error?: string };
    return {
      kind: 'error',
      message: body.error || 'Photo upload failed, but your report was still received.',
    };
  } catch {
    return {
      kind: 'error',
      message: 'Photo upload failed due to a network error, but your report was still received.',
    };
  }
}
