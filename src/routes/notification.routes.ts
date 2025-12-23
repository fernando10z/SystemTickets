// src/routes/notification.routes.ts
import { Router } from 'express';
import { NotificationController } from '@controllers/NotificationController';
import { authenticate } from '@middleware/auth.middleware';

const router = Router();
const notificationController = new NotificationController();

// Todas las rutas requieren autenticación
router.use(authenticate);

/**
 * @route   GET /api/notifications/recent
 * @desc    Obtener notificaciones recientes del usuario
 * @access  Private
 */
router.get('/recent', notificationController.getRecent);

/**
 * @route   GET /api/notifications/unread-count
 * @desc    Obtener contador de notificaciones no leídas
 * @access  Private
 */
router.get('/unread-count', notificationController.getUnreadCount);

/**
 * @route   POST /api/notifications/process-pending
 * @desc    Procesar notificaciones pendientes manualmente (testing)
 * @access  Private
 */
router.post('/process-pending', notificationController.processPending);

/**
 * @route   PUT /api/notifications/:id/read
 * @desc    Marcar notificación como leída
 * @access  Private
 */
router.put('/:id/read', notificationController.markAsRead);

/**
 * @route   PUT /api/notifications/read-all
 * @desc    Marcar todas las notificaciones como leídas
 * @access  Private
 */
router.put('/read-all', notificationController.markAllAsRead);

export default router;