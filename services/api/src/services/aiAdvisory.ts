import { Pool } from 'pg';

export interface AiAnalysisResponse {
  image_quality: { usable: boolean; reasons: string[] };
  species_guess: { label: string; confidence: number } | null;
  category_guess: string | null;
  model_version: string;
  notes: string;
}

/**
 * Optional, fire-and-forget advisory call to services/ai-service with a short timeout.
 * Never throws or blocks report submission or dispatch.
 */
export async function requestAdvisoryAnalysis(
  aiServiceUrl: string,
  imageBuffer: Buffer,
  mimeType: string,
  timeoutMs = 2_500,
): Promise<AiAnalysisResponse | null> {
  try {
    const formData = new FormData();
    const blob = new Blob([new Uint8Array(imageBuffer)], { type: mimeType });
    formData.append('file', blob, 'upload.bin');

    const res = await fetch(`${aiServiceUrl.replace(/\/$/, '')}/v1/analyze`, {
      method: 'POST',
      body: formData,
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!res.ok) return null;
    return (await res.json()) as AiAnalysisResponse;
  } catch {
    return null;
  }
}

export async function saveAdvisoryClassification(
  pool: Pool,
  input: {
    reportId: string;
    imageId: string | null;
    analysis: AiAnalysisResponse;
  },
): Promise<void> {
  await pool.query(
    `INSERT INTO animal_classifications (
       report_id, image_id, advisory_only, usable, quality_reasons,
       species_label, confidence, category_guess, model_version, notes
     )
     VALUES ($1, $2, true, $3, $4, $5, $6, $7, $8, $9)`,
    [
      input.reportId,
      input.imageId,
      input.analysis.image_quality.usable,
      input.analysis.image_quality.reasons,
      input.analysis.species_guess?.label ?? null,
      input.analysis.species_guess?.confidence ?? null,
      input.analysis.category_guess,
      input.analysis.model_version,
      input.analysis.notes,
    ],
  );
}
