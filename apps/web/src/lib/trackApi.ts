export interface TrackReportSummary {
  status: string;
  summary: string;
  last_updated_at: string;
  responder_accepted: boolean;
}

export type TrackReportResult =
  | { kind: 'ok'; data: TrackReportSummary }
  | { kind: 'not_found'; message: string }
  | { kind: 'error'; message: string };

const API_BASE = import.meta.env.VITE_API_BASE || '/api/v1';

/**
 * Queries POST /api/v1/track with report_id and tracking_code.
 */
export async function trackReportStatus(
  reportId: string,
  trackingCode: string,
): Promise<TrackReportResult> {
  try {
    const response = await fetch(`${API_BASE}/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        report_id: reportId.trim(),
        tracking_code: trackingCode.trim(),
      }),
    });

    if (response.status === 200) {
      const data = (await response.json()) as TrackReportSummary;
      return { kind: 'ok', data };
    }

    const body = (await response.json().catch(() => ({}))) as { error?: string };
    if (response.status === 404 || response.status === 400) {
      return {
        kind: 'not_found',
        message: body.error || 'Report not found or invalid tracking code.',
      };
    }

    return {
      kind: 'error',
      message: body.error || 'Tracking service is temporarily unavailable.',
    };
  } catch {
    return {
      kind: 'error',
      message: 'Could not reach the tracking service. Please check your connection.',
    };
  }
}
