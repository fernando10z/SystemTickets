// src/controllers/NotificationController.ts
import { Request, Response, NextFunction } from 'express';
import { NotificationService } from '@services/notification/NotificationService';
import { successResponse } from '@utils/response.util';
import { logger } from '@utils/logger.util';
import { AppError } from '@middleware/error.middleware';

export class NotificationController {
  private notificationService: NotificationService;

  constructor() {
    this.notificationService = new NotificationService();
  }

  /**
   * Obtener notificaciones recientes
   * GET /api/notifications/recent
   */
  getRecent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = (req as any).user?.userId;

      if (!userId) {
        throw new AppError('Usuario no autenticado', 401);
      }

      const limit = parseInt(req.query.limit as string) || 20;

      logger.info(`📬 Obteniendo notificaciones recientes para usuario ${userId}`);

      const notifications = await this.notificationService.getRecentNotifications(
        userId,
        limit
      );
      const unreadCount = await this.notificationService.getUnreadCount(userId);

      res.json(
        successResponse(
          {
            notifications,
            unread_count: unreadCount,
          },
          'Notificaciones obtenidas'
        )
      );
    } catch (error: any) {
      logger.error(`❌ Error obteniendo notificaciones: ${error.message}`);
      next(error);
    }
  };

  /**
 * Procesar notificaciones pendientes (para testing)
 * POST /api/notifications/process-pending
 */
processPending = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const userId = (req as any).user?.userId;

    if (!userId) {
      throw new AppError('Usuario no autenticado', 401);
    }

    logger.info('🔄 Procesando notificaciones pendientes manualmente...');

    const { NotificationWorker } = await import('@services/notification/NotificationWorker');
    const worker = new NotificationWorker();

    await worker.processPendingNotifications();

    res.json(successResponse(null, 'Notificaciones procesadas correctamente'));
  } catch (error: any) {
    logger.error(`❌ Error procesando notificaciones: ${error.message}`);
    next(error);
  }
};

  /**
   * Marcar notificación como leída
   * PUT /api/notifications/:id/read
   */
  markAsRead = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = (req as any).user?.userId;
      const notificationId = parseInt(req.params.id);

      if (!userId) {
        throw new AppError('Usuario no autenticado', 401);
      }

      logger.info(`✅ Marcando notificación ${notificationId} como leída`);

      await this.notificationService.markAsRead(notificationId, userId);

      res.json(successResponse(null, 'Notificación marcada como leída'));
    } catch (error: any) {
      logger.error(`❌ Error marcando notificación: ${error.message}`);
      next(error);
    }
  };

  /**
   * Marcar todas como leídas
   * PUT /api/notifications/read-all
   */
  markAllAsRead = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = (req as any).user?.userId;

      if (!userId) {
        throw new AppError('Usuario no autenticado', 401);
      }

      logger.info(`✅ Marcando todas las notificaciones como leídas para usuario ${userId}`);

      await this.notificationService.markAllAsRead(userId);

      res.json(successResponse(null, 'Todas las notificaciones marcadas como leídas'));
    } catch (error: any) {
      logger.error(`❌ Error marcando notificaciones: ${error.message}`);
      next(error);
    }
  };

  /**
   * Obtener contador de no leídas
   * GET /api/notifications/unread-count
   */
  getUnreadCount = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const userId = (req as any).user?.userId;

      if (!userId) {
        throw new AppError('Usuario no autenticado', 401);
      }

      const count = await this.notificationService.getUnreadCount(userId);

      res.json(successResponse({ count }, 'Contador obtenido'));
    } catch (error: any) {
      logger.error(`❌ Error obteniendo contador: ${error.message}`);
      next(error);
    }
  };
}