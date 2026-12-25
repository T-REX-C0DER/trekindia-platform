import { Router } from 'express';
import * as communityController from '../controllers/communityController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();

// Match the signed-in community gateway, including directory searches and reads.
router.use(requireAuth);
router.get('/draft', communityController.postDraft);
router.put('/draft', communityController.postDraft);
router.delete('/draft', communityController.postDraft);
router.post('/posts/:id/report', communityController.reportPost);

// ─── Posts ───────────────────────────────────────────────────────────────────
router.get('/posts', communityController.listPosts);
router.post('/posts', communityController.createPost);
router.post('/posts/:id/like', communityController.toggleLike);
router.post('/posts/:id/save', communityController.toggleSave);
router.delete('/posts/:id', communityController.deletePost);

// ─── Comments ────────────────────────────────────────────────────────────────
router.get('/posts/:id/comments', communityController.getComments);
router.post('/posts/:id/comments', communityController.addComment);
router.post('/posts/:id/comments/:commentId/like', communityController.toggleCommentLike);
router.delete('/posts/:id/comments/:commentId', communityController.deleteComment);

// ─── Stories ─────────────────────────────────────────────────────────────────
router.get('/stories', communityController.getStories);
router.post('/stories', communityController.addStory);

// ─── Trekkers Directory & Profiles ───────────────────────────────────────────
router.get('/trekkers', communityController.listTrekkers);
router.get('/trekkers/:identifier', communityController.getTrekkerProfile);
router.post('/trekkers/:id/follow', communityController.toggleFollow);

// ─── Messaging ───────────────────────────────────────────────────────────────
router.get('/messages/unread-count', communityController.getUnreadMessagesCount);
router.get('/messages/conversations', communityController.getConversations);
router.post('/messages/conversations/direct', communityController.getOrCreateDirectConversation);
router.get('/messages/conversations/:id', communityController.getConversation);
router.post('/messages/conversations/:id/messages', communityController.sendMessage);
router.post('/messages/conversations/:id/read', communityController.markConversationRead);
router.delete('/messages/conversations/:id/messages/:messageId', communityController.deleteMessage);
router.delete('/messages/conversations/:id', communityController.deleteConversationForMe);
router.post('/messages/conversations/:id/request', communityController.handleMessageRequest);

// ─── Notifications ───────────────────────────────────────────────────────────
router.get('/notifications', communityController.getNotifications);
router.post('/notifications/read', communityController.markNotificationsRead);

// ─── Search ──────────────────────────────────────────────────────────────────
router.get('/search', communityController.searchCommunity);

// ─── User Search (searches real registered DB users) ─────────────────────────
// GET /api/community/users/search?q=rahul&location=all&experience=all&limit=20
router.get('/users/search', communityController.searchUsers);

export default router;
