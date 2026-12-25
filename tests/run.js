import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import nodemailer from 'nodemailer';
import WebSocket from 'ws';
import { checkMessagingIsolation } from './test_messaging_isolation.js';
import pool, { query } from '../backend/src/config/database.js';
import { runMigrations } from '../backend/src/config/initDb.js';

assert.match(process.env.DB_NAME, /^trekindia_test_[a-f0-9]{16}$/);
assert.equal(process.env.NODE_ENV, 'test');
const origin = process.env.CLIENT_URL;
const mail = [];
// In-memory outbox. Never deliver test mail to an SMTP server.
nodemailer.createTransport = () => ({ sendMail: async message => mail.push(message) });
process.env.SMTP_URL = 'smtp://localhost';
process.env.SMTP_FROM = 'trekindia@example.test';
let calls = 0;
function client() {
  const session = { cookie: '' };
  session.api = async (path, body, expected = 200, method = body ? 'POST' : 'GET') => {
    const res = await fetch(origin + '/api' + path, { method,
      headers: { 'content-type': 'application/json', cookie: session.cookie },
      body: body && JSON.stringify(body) });
    const data = await res.json();
    assert.equal(res.status, expected, method + ' ' + path + ' returned ' + res.status + ' ' + (data.message || ''));
    if (res.headers.has('set-cookie')) session.cookie = res.headers.get('set-cookie').split(';')[0];
    calls++;
    return data;
  };
  return session;
}
const password = 'Trek-demo-2026!';
async function signup(username) {
  const account = client();
  account.email = username + '@example.test';
  account.id = (await account.api('/auth/register', {
    email: account.email, username, full_name: 'Trail Tester', password
  }, 201)).user.user_id;
  return account;
}
async function integration() {
  const guest = client();
  const a = await signup('trailtest');
  const b = await signup('trekpartner');
  const c = await signup('otherhiker');
  await runMigrations();
  await b.api('/auth/me');
  await guest.api('/profile', null, 401);
  await guest.api('/ai/visual/admin/metrics', null, 401);
  await a.api('/ai/visual/admin/metrics', null, 403);
  await guest.api('/newsletter', { email: 'invalid' }, 400);
  for (let i = 0; i < 2; i++) await a.api('/newsletter', { email: a.email });
  assert.equal((await query('SELECT * FROM newsletter_subscriptions')).rowCount, 1);
  for (const path of ['/backend/src/server.js', '/package.json', '/DataBase/trekindia_backup_20261110.sql']) {
    assert.equal((await fetch(origin + path, { method: 'HEAD' })).status, 404);
  }
  const search = await guest.api('/treks?search=roopkund&state=Uttarakhand&limit=1');
  assert.ok(search.pagination.total);
  const trek = search.data[0];
  const id = trek.trek_id;
  assert.equal(trek.slug, 'roopkund');
  assert.equal((await guest.api('/treks?search=roopkund&state=Kerala')).pagination.total, 0);
  assert.ok((await guest.api('/treks/map')).count > 0);
  assert.ok((await guest.api('/treks/companies')).data.length);
  assert.ok((await guest.api('/gear/categories')).data.length);
  const matches = await guest.api('/treks/recommendations?duration=0&season=3&experience=1&fitness=0&budget=0&difficulty=Easy');
  assert.ok(matches.data.length && matches.data.every(t => t.days <= 2 && t.difficulty === 'Easy'));
  await a.api('/treks/' + id + '/save', { saved: true });
  assert.ok((await a.api('/profile/treks?status=saved')).treks.length);
  assert.equal((await b.api('/profile/treks?status=saved')).treks.length, 0);
  await a.api('/treks/' + id + '/complete', { rating: 5 });
  assert.equal((await a.api('/treks/' + id + '/user-status')).completed, true);
  for (const view of ['', '/badges', '/activity', '/adventure-map']) await a.api('/profile' + view);
  await b.api('/profile', { username: 'trekpartner' }, 200, 'PUT');
  await b.api('/profile', { username: 'x' }, 400, 'PUT');
  const privacy = await a.api('/profile/preferences', { privacy_level: 'private' }, 200, 'PUT');
  assert.equal(privacy.user.settings.privacy_level, 'private');
  const preferences = await a.api('/profile/preferences', { email_notifications: false }, 200, 'PUT');
  assert.equal(preferences.user.settings.privacy_level, 'private');
  const hidden = await b.api('/community/trekkers/' + a.id);
  assert.deepEqual(hidden.profile.completed_treks_list, []);
  assert.equal(hidden.profile.treks_completed, null);
  assert.ok((await a.api('/community/trekkers/' + a.id)).profile.completed_treks_list.length);
  await a.api('/treks/' + id + '/uncomplete', {});
  assert.equal((await a.api('/treks/' + id + '/user-status')).completed, false);
  const items = [{ id: 'test', name: 'Trekking pole', checked: true }];
  await a.api('/profile/checklist', { items }, 200, 'PUT');
  assert.deepEqual((await a.api('/profile/checklist')).items, items);
  await a.api('/profile/reviews', { trek_id: id, rating: 4, review_text: 'Trail report' }, 200);
  assert.equal((await guest.api('/treks/slug/roopkund/reviews')).data[0].review_text, 'Trail report');
  assert.equal((await a.api('/offline/treks/roopkund/package')).package.trek.slug, 'roopkund');
  const local = await a.api('/ai/cost/estimate', { trek_id: id });
  const full = await a.api('/ai/cost/estimate', { trek_id: id, travel_fare: 1000 });
  assert.equal(full.active_plan.total_group_cost_inr - local.active_plan.total_group_cost_inr, 2240);
  await a.api('/ai/cost/estimate', { trek_id: id, group_size: 0 }, 400);
  const safety = await a.api('/ai/safety/assess', { trek_id: id, symptoms: ['ataxia'] });
  assert.equal(safety.safety_assessment.emergency_guidance.severity, 'CRITICAL_URGENT');
  assert.equal(safety.environmental_data.is_live, false);
  const meal = await a.api('/ai/nutrition/plan', { trek_id: id, duration_days: 8, diet_type: 'Vegan' });
  assert.equal(meal.nutrition_plan.daily_meals.length, 8);
  assert.doesNotMatch(JSON.stringify(meal.nutrition_plan), /ghee|milk|paneer|chicken|butter/i);
  await a.api('/ai/nutrition/plan', { trek_id: id, duration_days: -1 }, 400);
  await a.api('/ai/nutrition/plan', { trek_id: id, allergies: ['nuts'] }, 400);
  assert.ok(meal.plan_id);
  await a.api('/ai/nutrition/plans/' + meal.plan_id);
  await b.api('/ai/nutrition/plans/' + meal.plan_id, null, 404);
  const incident = await a.api('/sos/incidents', { trek_id: id, incident_type: 'other', description: 'Local fixture only' }, 201);
  assert.equal(incident.contacts_notified_count, 0);
  await a.api('/sos/incidents/' + incident.incident_id);
  await b.api('/sos/incidents/' + incident.incident_id, null, 404);
  await guest.api('/sos/incidents/' + incident.incident_id, null, 401);
  console.log('Passed catalog, profile, planning, reviews, offline packages and incident records');
  await guest.api('/community/trekkers', null, 401);
  const draft = { caption: 'Draft test', images: [] };
  await a.api('/community/draft', draft, 200, 'PUT');
  assert.deepEqual((await a.api('/community/draft')).draft, draft);
  assert.equal((await b.api('/community/draft')).draft, null);
  await a.api('/community/draft', null, 200, 'DELETE');
  assert.equal((await a.api('/community/draft')).draft, null);
  const { post } = await a.api('/community/posts', { caption: 'Trail test #Hike', trek_id: id }, 201);
  await a.api('/community/stories', { media_url: '/Nature.jpg', caption: 'Trail sunrise', trek_id: id }, 201);
  assert.ok((await b.api('/community/stories')).stories.length);
  const url = '/community/posts/' + post.post_id;
  const profile = await b.api('/community/trekkers/' + a.id);
  assert.equal(profile.profile.posts[0].post_id, post.post_id);
  for (let i = 0; i < 2; i++) await b.api(url + '/report', {});
  assert.equal((await query('SELECT post_id FROM community_post_reports')).rowCount, 1);
  await b.api(url + '/like', {});
  await b.api(url + '/save', {});
  await b.api(url + '/comments', { content: 'Great trail' }, 201);
  assert.equal((await a.api(url + '/comments')).count, 1);
  const chats = '/community/messages/conversations';
  const conv = await a.api(chats + '/direct', { participant_id: b.id });
  const thread = chats + '/' + conv.conversation_id;
  const socket = new WebSocket(origin.replace('http:', 'ws:') + '/ws/messages', { headers: { cookie: b.cookie } });
  try {
    await once(socket, 'open');
    const received = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('No direct WebSocket delivery')), 5000);
      socket.on('message', msg => {
        if (String(msg).includes('Test trail chat')) { clearTimeout(timer); resolve(); }
      });
    });
    const payload = { content: 'Test trail chat', message_type: 'text', client_message_id: 'trail-1' };
    await a.api(thread + '/messages', payload, 201);
    await received;
    await checkMessagingIsolation(a, b, c, conv.conversation_id);
  } finally { socket.close(); }
  console.log('Passed community and WebSocket delivery');
  await a.api('/auth/email-link', { email: a.email, purpose: 'verify' });
  await a.api('/auth/redeem', { purpose: 'verify', token: mail.pop().text.match(/#verify=(\w+)/)[1] });
  assert.equal((await a.api('/auth/me')).user.is_verified, true);
  await guest.api('/auth/email-link', { email: a.email });
  const reset = { token: mail.pop().text.match(/#reset=(\w+)/)[1], password: 'Replaced-test2026!' };
  const oldSocket = new WebSocket(origin.replace('http:', 'ws:') + '/ws/messages', { headers: { cookie: a.cookie, origin } });
  await once(oldSocket, 'open');
  const closed = once(oldSocket, 'close', { signal: AbortSignal.timeout(5000) });
  await guest.api('/auth/redeem', reset);
  assert.equal((await closed)[0], 4001);
  await guest.api('/auth/redeem', reset, 400);
  await a.api('/auth/me', null, 401);
  await a.api('/auth/login', { email: a.email, password: reset.password });
  await a.api('/auth/me');
  await a.api('/auth/logout', {});
  await a.api('/auth/me', null, 401);
  console.log('Passed verification, password recovery, session invalidation and sign-out');
  await c.api('/profile/account', { password }, 200, 'DELETE');
  await c.api('/auth/me', null, 401);
  console.log(calls, 'API responses checked');
}

try {
  await import('../backend/src/server.js');
  await integration();
  execFileSync(process.execPath, ['tests/test_community_db.js'], { stdio: 'inherit' });
  if (process.argv.includes('--browser')) await import('./browser.js');
  else execFileSync(process.execPath, ['tests/test_ai_visual.js'], { stdio: 'inherit' });
  await pool.end();
  process.exit(0);
} catch (error) {
  console.error(error);
  process.exit(1);
}
