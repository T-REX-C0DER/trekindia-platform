import { query, getClient } from '../config/database.js';

// Incident recording has no dispatch integration. Keep the emergency prompt available without a login.
const emergencySteps = [
  'Call 112 in India for emergency assistance.',
  'Tell the operator your location, what happened and who needs help.',
  'Follow the emergency operator’s instructions.'
];

/**
 * Report an emergency incident
 */
export async function createEmergencyIncident({
  userId = null,
  trekId = null,
  incidentType = 'medical',
  severity = 'high',
  description = '',
  latitude = null,
  longitude = null,
  locationAccuracyM = null,
  locationTimestamp = null
}) {
  const normType = (incidentType || 'medical').toLowerCase();
  const protocol = { primary_actions: emergencySteps };

  // Fetch Trek info if trekId supplied
  let trekName = 'Unspecified Trail';
  if (trekId) {
    const trekRes = await query(`SELECT trek_name FROM treks WHERE trek_id = $1`, [trekId]);
    if (trekRes.rows.length > 0) trekName = trekRes.rows[0].trek_name;
  }

  // 3. Generate concise emergency notification message
  const coordsStr = (latitude !== null && longitude !== null)
    ? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}${locationAccuracyM ? ' (±' + Math.round(locationAccuracyM) + 'm)' : ''}`
    : 'Location unavailable';

  const conciseMessage = `EMERGENCY ALERT: TrekIndia SOS incident reported on ${trekName}. Type: ${incidentType.toUpperCase()}. Location: ${coordsStr}. Details: "${description || 'Assistance requested'}".`;

  // This is a record only. Never forward coordinates to an AI provider or claim delivery.
  const aiSummary = conciseMessage;
  const notificationsSent = [];
  const auditLog = [{
    action: 'INCIDENT_CREATED',
    timestamp: new Date().toISOString(),
    details: 'Incident recorded. No notifications sent.'
  }];

  // Insert into PostgreSQL
  const client = await getClient();
  let incidentRecord;
  try {
    await client.query('BEGIN');
    const insertRes = await client.query(
      `INSERT INTO sos_incidents (
         user_id, trek_id, incident_type, severity, description,
         latitude, longitude, location_accuracy_m, location_timestamp,
         status, ai_summary, first_aid_guidance, notifications_sent, audit_log
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING *`,
      [
        userId,
        trekId,
        normType,
        severity,
        description || null,
        latitude,
        longitude,
        locationAccuracyM,
        locationTimestamp ? new Date(locationTimestamp) : new Date(),
        'reported',
        aiSummary,
        JSON.stringify(protocol),
        JSON.stringify(notificationsSent),
        JSON.stringify(auditLog)
      ]
    );
    incidentRecord = insertRes.rows[0];
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }

  return {
    success: true,
    incident_id: incidentRecord.incident_id,
    incident_status: incidentRecord.status,
    reported_at: incidentRecord.created_at,
    summary: aiSummary,
    dispatch_message: conciseMessage,
    contacts_notified_count: 0,
    contacts_dispatched: notificationsSent,
    first_aid_guidance: protocol,
    emergency_direct_numbers: [{ name: 'India emergency services', phone: '112' }],
    status_notice: 'Record saved only. No contacts or rescue services have been alerted. Call 112 for emergency assistance in India.'
  };
}

/**
 * Retrieve incident details
 */
export async function getEmergencyIncident(incidentId, currentUserId = null) {
  const res = await query(
    `SELECT i.*, t.trek_name
     FROM sos_incidents i
     LEFT JOIN treks t ON i.trek_id = t.trek_id
     WHERE i.incident_id = $1 AND i.user_id = $2`,
    [incidentId, currentUserId]
  );

  if (res.rows.length === 0) {
    throw Object.assign(new Error('Emergency incident record not found.'), { statusCode: 404 });
  }

  const incident = res.rows[0];
  return {
    success: true,
    incident
  };
}

/**
 * List trusted emergency contacts for a user
 */
export async function getEmergencyContacts(userId) {
  const res = await query(
    `SELECT * FROM sos_contacts WHERE user_id = $1 ORDER BY created_at ASC`,
    [userId]
  );
  return res.rows;
}

/**
 * Add a trusted emergency contact
 */
export async function addEmergencyContact(userId, { name, phone, email, relationship }) {
  if (!name || !phone) {
    throw new Error('Contact name and phone number are required.');
  }

  const res = await query(
    `INSERT INTO sos_contacts (user_id, name, phone, email, relationship, is_verified)
     VALUES ($1, $2, $3, $4, $5, false)
     RETURNING *`,
    [userId, name.trim(), phone.trim(), email ? email.trim() : null, relationship ? relationship.trim() : 'Family']
  );
  return res.rows[0];
}

/**
 * Delete a trusted emergency contact
 */
export async function deleteEmergencyContact(userId, contactId) {
  const res = await query(
    `DELETE FROM sos_contacts WHERE contact_id = $1 AND user_id = $2 RETURNING contact_id`,
    [contactId, userId]
  );
  if (res.rows.length === 0) {
    throw new Error('Contact not found or you do not have permission to delete it.');
  }
  return true;
}

