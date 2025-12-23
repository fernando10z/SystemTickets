// src/jobs/notification.job.ts
import cron from 'node-cron';
import { NotificationWorker } from '@services/notification/NotificationWorker';
import { logger } from '@utils/logger.util';

const notificationWorker = new NotificationWorker();

/**
 * Job que procesa notificaciones pendientes cada 1 minuto
 */
export const startNotificationJob = (): void => {
  logger.info('🔔 Iniciando job de notificaciones...');

  // Ejecutar cada 1 minuto
  cron.schedule('*/1 * * * *', async () => {
    try {
      await notificationWorker.processPendingNotifications();
    } catch (error) {
      logger.error('❌ Error en job de notificaciones:', error);
    }
  });

  logger.info('✅ Job de notificaciones iniciado - Se ejecuta cada 1 minuto');
};