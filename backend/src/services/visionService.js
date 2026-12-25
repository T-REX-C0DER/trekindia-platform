// Present image retrieval results separately from unverified location and trail conditions.
import crypto from 'crypto';
import {
  searchVisualIntelligence
} from './visualIntelligenceService.js';

// ─── Shared image utility ────────────────────────────────────────────────────

/**
 * Validate and normalise a Base64-encoded image string.
 * Strips data-URL prefixes, verifies the payload is non-empty,
 * computes a SHA-256 hash and returns a cleaned result.
 *
 * Used by photoDiscoveryService and visionService.
 *
 * @param {string} base64Input  Raw or data-URL-prefixed Base64 string
 * @param {string} mimeType     MIME type (default: 'image/jpeg')
 * @returns {{ cleanBase64: string, hash: string, mimeType: string }}
 */
export function validateImageInput(base64Input, mimeType = 'image/jpeg') {
  if (!base64Input || typeof base64Input !== 'string') {
    throw new Error('validateImageInput: base64Input must be a non-empty string.');
  }

  // Strip data-URL prefix if present  (e.g. "data:image/png;base64,...")
  let clean = base64Input;
  const dataUrlMatch = base64Input.match(/^data:([a-z0-9+/]+\/[a-z0-9+/]+);base64,/i);
  if (dataUrlMatch) {
    // Infer mimeType from data-URL if caller passed the default
    if (mimeType === 'image/jpeg') mimeType = dataUrlMatch[1];
    clean = base64Input.slice(dataUrlMatch[0].length);
  }

  // Remove any whitespace that could break atob
  clean = clean.replace(/\s/g, '');

  if (!clean) {
    throw new Error('validateImageInput: Base64 payload is empty after stripping prefix.');
  }

  // Compute SHA-256 of the raw bytes for de-duplication / caching
  const rawBuffer = Buffer.from(clean, 'base64');
  const hash = crypto.createHash('sha256').update(rawBuffer).digest('hex');

  // Normalise common aliases
  const mimeNorm = mimeType.toLowerCase().trim();
  const finalMime = (['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'].includes(mimeNorm))
    ? mimeNorm
    : 'image/jpeg';

  return { cleanBase64: clean, hash, mimeType: finalMime };
}

export async function analyzeMountainImage({
  imageBase64,
  mimeType = 'image/jpeg',
  stateHint = null,
  consentRetained = false,
  geographicContext = null,
}) {
  // ── 1. Run the visual intelligence search ───────────────────────────────
  const viResult = await searchVisualIntelligence({
    imageBase64,
    mimeType,
    stateFilter: stateHint || geographicContext?.state || null,
    geographicContext,
    limit: 5,
  });

  // ── 2. Extract top match and terrain data ────────────────────────────────
  const topTrek = viResult.primary_destination;
  const summary = topTrek
    ? `This image resembles a reference for ${topTrek.name} (${topTrek.state || 'India'}).`
    : 'No confident destination match. Any suggestions below are visually similar trails.';
  const confidenceScore = topTrek?.calibrated_score ?? null;
  const archetype = viResult.detected_terrain?.archetype || 'Unknown';

  const allCandidates = [
    ...(viResult.primary_destination ? [viResult.primary_destination] : []),
    ...(Array.isArray(viResult.alternative_candidates) ? viResult.alternative_candidates : []),
  ];

  const suggestedTreks = allCandidates.slice(0, 5).map(t => ({
    trek_name: t.name,
    slug: t.slug || null,
    state_name: t.state || null,
    district: t.district || null,
    difficulty: t.difficulty || null,
    similarity_percentage: t.similarity_percentage || null,
    calibrated_score: t.calibrated_score ?? null,
  }));

  // ── 6. Return TrekVision-formatted response ──────────────────────────────
  return {
    success: true,
    is_confident_match: viResult.is_confident_match,
    analysis: {
      summary,
      mountain_range: null,
      state: topTrek?.state || null,
      confidence_score: confidenceScore,
      identified_peaks: [],
      terrain: {
        type: archetype,
        trail_condition: null
      },
      snow_and_ice: { presence: null, coverage_percentage: null },
      safety_observations: ['Confirm the route and current conditions locally before travelling.'],
    },
    suggested_treks: suggestedTreks,
    message: viResult.message || (topTrek
      ? `Reference match for ${topTrek.name}.`
      : 'Could not confidently identify the destination from this image.'),
    disclaimer: viResult.disclaimer
      || 'TrekIndia Visual Intelligence uses multimodal landscape retrieval. '
      + 'Visual similarity indicates comparable terrain and does not constitute certified GPS provenance.',
    retrieval_metadata: viResult.retrieval_metadata || null,
  };
}
