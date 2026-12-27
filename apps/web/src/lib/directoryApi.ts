import { AnimalCategory } from './reportValidation';

export interface NearbyOrganizationItem {
  id: string;
  name: string;
  type: string;
  distance_km: number;
  serves_categories: AnimalCategory[];
  public_phone: string | null;
  is_demo: boolean;
}

export type NearbyDirectoryResult =
  | { kind: 'ok'; results: NearbyOrganizationItem[]; message: string | null }
  | { kind: 'error'; message: string };

const API_BASE = import.meta.env.VITE_API_BASE || '/api/v1';

/**
 * Queries GET /api/v1/directory/nearby for verified responder organizations.
 */
export async function fetchNearbyResponders(params: {
  latitude: number;
  longitude: number;
  category?: AnimalCategory;
  radius_km?: number;
}): Promise<NearbyDirectoryResult> {
  const qs = new URLSearchParams({
    latitude: String(params.latitude),
    longitude: String(params.longitude),
    radius_km: String(params.radius_km ?? 25),
  });
  if (params.category) {
    qs.set('category', params.category);
  }

  try {
    const response = await fetch(`${API_BASE}/directory/nearby?${qs.toString()}`);
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      return {
        kind: 'error',
        message:
          body.error ||
          'Directory is temporarily unavailable. Please call a local veterinary hospital or helpline directly.',
      };
    }

    const data = (await response.json()) as {
      results: NearbyOrganizationItem[];
      message: string | null;
    };
    return {
      kind: 'ok',
      results: Array.isArray(data.results) ? data.results : [],
      message: data.message ?? null,
    };
  } catch {
    return {
      kind: 'error',
      message:
        'Could not reach the directory right now. Please check your connection or call a local vet directly.',
    };
  }
}
