import { query } from '../config/database.js';

// General planning information. Elevation alone cannot determine individual risk.
// https://www.cdc.gov/yellow-book/hcp/environmental-hazards-risks/high-altitude-travel-and-altitude-illness.html
const preparation = [
  'Confirm weather, overnight stops and evacuation options with a local guide.',
  'Plan a gradual ascent and allow time to acclimatize.',
  'Do not ascend with symptoms of altitude illness. Descend if symptoms worsen.'
];

export function getAltitudeZone(elevationM) {
  const height = Number(elevationM);
  if (!Number.isFinite(height) || height <= 0) {
    return { label: 'Elevation unavailable', riskLevel: 'UNKNOWN',
      amsRisk: 'Confirm the route elevation and sleeping altitudes before travel.', rules: preparation };
  }
  const [label, riskLevel] = height >= 5500 ? ['Extreme altitude', 'CRITICAL']
    : height >= 3500 ? ['Very high altitude', 'HIGH']
    : height >= 2500 ? ['High altitude', 'MODERATE'] : ['Lower altitude', 'LOW'];
  return { label, riskLevel, rules: preparation,
    amsRisk: 'Sleeping elevation, speed of ascent and personal history affect your risk. Discuss your itinerary with a health professional.' };
}

// No forecast provider is configured.
export async function getTrekWeatherContext() {
  return { is_live: false, warning: 'Check the latest local weather forecast before departure.' };
}

/**
 * Assess safety profile for a specific trek
 */
export async function assessTrekSafety({ trekId, trekSlug, userCurrentAltitude = 0, reportedSymptoms = [], acclimatizationDays = 0 }) {
  // 1. Fetch verified trek information from PostgreSQL
  let trekQuery = `
    SELECT t.*, s.state_name, d.district_name, tl.latitude, tl.longitude
    FROM treks t
    LEFT JOIN states s ON t.state_id = s.state_id
    LEFT JOIN districts d ON t.district_id = d.district_id
    LEFT JOIN trek_locations tl ON t.trek_id = tl.trek_id
  `;

  let trekRes;
  if (trekId) {
    trekRes = await query(`${trekQuery} WHERE t.trek_id = $1`, [trekId]);
  } else if (trekSlug) {
    trekRes = await query(`${trekQuery} WHERE t.slug = $1`, [trekSlug]);
  } else {
    throw new Error('Either trekId or trekSlug is required for safety assessment.');
  }

  if (trekRes.rows.length === 0) {
    throw new Error('Trek not found in database.');
  }

  const trek = trekRes.rows[0];
  const maxAltitudeM = Math.max(Number(trek.elevation_m) || 0, Number(trek.highest_point_m) || 0);
  const altitudeGainM = trek.altitude_gain_m == null ? null : Number(trek.altitude_gain_m);
  const altitudeZone = getAltitudeZone(maxAltitudeM);
  const weather = await getTrekWeatherContext(trek);

  // 2. Deterministic Symptoms & Emergency Assessment
  const seriousSymptoms = ['ataxia', 'confusion', 'breathlessness_at_rest', 'blue_lips', 'extreme_cough', 'persistent_vomiting'];
  const reportedSerious = reportedSymptoms.filter(s => typeof s === 'string' && seriousSymptoms.includes(s.trim().toLowerCase().replaceAll(' ', '_')));
  const hasCriticalSymptoms = reportedSerious.length > 0;

  let emergencyGuidance = null;
  if (hasCriticalSymptoms) {
    emergencyGuidance = {
      severity: 'CRITICAL_URGENT',
      action_required: 'IMMEDIATE DESCENT',
      protocol: 'Call for emergency medical help. Stop climbing and descend immediately with assistance. Do not leave the person alone.',
      reported_red_flags: reportedSerious
    };
  } else if (reportedSymptoms.length > 0) {
    emergencyGuidance = {
      severity: 'SYMPTOMS_REPORTED',
      action_required: 'REST & DO NOT ASCEND',
      protocol: 'Stop ascending and seek medical advice. Descend if symptoms worsen. Seek emergency help for severe symptoms.',
      reported_symptoms: reportedSymptoms
    };
  }

  // 3. Deterministic Preparation Checklist
  const preparationChecklist = [
    { item: 'Layered thermal clothing (base, fleece, windproof hardshell)', required: true },
    { item: 'UV Protection Sunglasses (Category 3 or 4 rated for high altitude)', required: maxAltitudeM > 2500 },
    { item: 'First aid kit and personal medical supplies', required: true },
    { item: 'Water purification supplies', required: true },
    { item: 'Emergency offline GPX maps & whistle', required: true }
  ];

  const brief = altitudeZone.amsRisk + ' ' + weather.warning;

  return {
    success: true,
    trek: {
      trek_id: trek.trek_id,
      name: trek.trek_name,
      slug: trek.slug,
      state: trek.state_name,
      district: trek.district_name,
      max_elevation_m: maxAltitudeM,
      altitude_gain_m: altitudeGainM,
      difficulty: trek.difficulty,
      duration: trek.duration_label || `${trek.duration_hours || 4} hours`
    },
    safety_assessment: {
      altitude_zone: altitudeZone.label,
      risk_level: altitudeZone.riskLevel,
      ams_risk_summary: altitudeZone.amsRisk,
      deterministic_rules: altitudeZone.rules,
      ai_explanation: brief,
      emergency_guidance: emergencyGuidance
    },
    environmental_data: weather,
    checklist: preparationChecklist,
    disclaimer: 'TrekIndia AI Altitude Guardian is an educational safety tool and does not constitute formal medical diagnosis, clearance, or emergency dispatch.'
  };
}

