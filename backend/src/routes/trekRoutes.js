/**
 * TrekIndia — Trek Routes
 * IMPORTANT: /map, /search, /slug/:slug MUST come before /:id
 * to avoid Express treating them as :id params.
 */

import { query } from '../config/database.js';
import { recommendTreks } from '../services/plannerService.js';
import { Router } from 'express';
import * as trekController from '../controllers/trekController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

// Lightweight map endpoint (must be first)
router.get('/map',                          trekController.mapTreks);

router.get('/recommendations', async (req, res, next) => {
  try {
    res.json({ success: true, data: await recommendTreks(req.query) });
  } catch (err) { next(err); }
});

router.get('/companies', async (req, res, next) => {
  try {
    const { rows } = await query(`SELECT company_name, website_url,
      jsonb_array_length(treks) AS routes FROM trek_companies
      WHERE website_url ~* '^https?://' ORDER BY routes DESC NULLS LAST, company_name`);
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
});

router.get('/slug/:slug/reviews', async (req, res, next) => {
  try {
    const { rows } = await query(`SELECT r.rating, r.review_text, r.updated_at, u.username
      FROM trek_reviews r JOIN treks t USING (trek_id) JOIN users u USING (user_id)
      WHERE t.slug = $1 AND t.status = 'active' ORDER BY r.updated_at DESC LIMIT 50`, [req.params.slug]);
    res.json({ success: true, data: rows });
  } catch (err) { next(err); }
});

// Search
router.get('/search',                       trekController.searchTreks);

// Slug-based user actions & lookup (must be before /:id)
router.get('/slug/:slug/user-status',       requireAuth, trekController.getTrekUserStatus);
router.post('/slug/:slug/complete',         requireAuth, trekController.completeTrek);
router.post('/slug/:slug/completions',      requireAuth, trekController.completeTrek);
router.post('/slug/:slug/uncomplete',       requireAuth, trekController.uncompleteTrek);
router.post('/slug/:slug/save',             requireAuth, trekController.toggleSaveTrek);
router.get('/slug/:slug/memories',          trekController.getTrekMemories);
router.post('/slug/:slug/memories',         requireAuth, trekController.addTrekMemory);
router.delete('/slug/:slug/memories/:memoryId', requireAuth, trekController.deleteTrekMemory);
router.get('/slug/:slug/companies',         trekController.getTrekCompanies);
router.get('/slug/:slug',                   trekController.getTrekBySlug);

// ID-based user actions
router.get('/:id/user-status',              requireAuth, trekController.getTrekUserStatus);
router.post('/:id/complete',                requireAuth, trekController.completeTrek);
router.post('/:id/completions',             requireAuth, trekController.completeTrek);
router.post('/:id/uncomplete',              requireAuth, trekController.uncompleteTrek);
router.post('/:id/save',                    requireAuth, trekController.toggleSaveTrek);
router.get('/:id/memories',                 trekController.getTrekMemories);
router.post('/:id/memories',                requireAuth, trekController.addTrekMemory);
router.delete('/:id/memories/:memoryId',    requireAuth, trekController.deleteTrekMemory);

// Trek companies by numeric ID
router.get('/:id/companies',                trekController.getTrekCompanies);

// List all treks (paginated, filterable, sortable)
router.get('/',                             trekController.listTreks);

// Single trek by numeric ID
router.get('/:id',                          trekController.getTrekById);

export default router;

