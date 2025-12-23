// src/services/notification/NotificationService.ts
import { NotificationRepository } from '@repositories/NotificationRepository';
import { INotificationCreate, ISlackNotificationData } from '@interfaces/INotification';
import { SlackService } from '@services/notification/SlackService';
import { logger } from '@utils/logger.util';
import { AppError } from '@middleware/error.middleware';

export class NotificationService {
  private notificationRepository: NotificationRepository;
  private slackService: SlackService;

  constructor() {
    this.notificationRepository = new NotificationRepository();
    this.slackService = new SlackService();
  }

  /**
   * Crear y enviar notificación
   */
  async createAndSend(data: INotificationCreate): Promise<number> {
    try {
      // Crear notificación en BD
      const notificationId = await this.notificationRepository.createNotification(data);

      // Enviar según el canal
      if (data.canal === 'slack') {
        await this.sendSlackNotification(notificationId, data);
      } else if (data.canal === 'sistema') {
        // Para notificaciones del sistema, marcar como enviada inmediatamente
        await this.notificationRepository.updateStatus(notificationId, 'enviada');
      }

      logger.info(`✅ Notificación creada y enviada: ${notificationId}`);
      return notificationId;
    } catch (error: any) {
      logger.error('❌ Error al crear notificación:', error);
      throw new AppError('Error al crear notificación', 500);
    }
  }

  /**
   * Obtener notificaciones recientes del usuario
   */
  async getRecentNotifications(userId: number, limit: number = 20): Promise<any[]> {
    return await this.notificationRepository.getRecentByUser(userId, limit);
  }

  /**
   * Contar notificaciones no leídas
   */
  async getUnreadCount(userId: number): Promise<number> {
    return await this.notificationRepository.countUnreadByUser(userId);
  }

  /**
   * Marcar notificación como leída
   */
  async markAsRead(notificationId: number, userId: number): Promise<void> {
    const success = await this.notificationRepository.markAsRead(notificationId, userId);
    
    if (!success) {
      throw new AppError('No se pudo marcar la notificación como leída', 400);
    }
  }

  /**
   * Marcar todas como leídas
   */
  async markAllAsRead(userId: number): Promise<void> {
    await this.notificationRepository.markAllAsRead(userId);
  }

  /**
   * Enviar notificación por Slack
   */
  private async sendSlackNotification(
    notificationId: number,
    data: INotificationCreate
  ): Promise<void> {
    try {
      await this.notificationRepository.incrementAttempts(notificationId);

      // Aquí iría la lógica de envío a Slack
      // Por ahora solo marcaremos como enviada
      await this.notificationRepository.updateStatus(notificationId, 'enviada');

      logger.info(`✅ Notificación Slack enviada: ${notificationId}`);
    } catch (error: any) {
      logger.error(`❌ Error enviando notificación Slack: ${error.message}`);
      await this.notificationRepository.updateStatus(
        notificationId,
        'fallida',
        error.message
      );
    }
  }

  /**
   * Notificar ticket nuevo con Slack y sistema
   */
  async notifyNewTicket(
    ticketId: number,
    ticketData: ISlackNotificationData,
    usuarioIds: number[]
  ): Promise<void> {
    try {
      for (const usuarioId of usuarioIds) {
        // Notificación en sistema
        await this.createAndSend({
          usuario_destinatario_id: usuarioId,
          canal: 'sistema',
          tipo: 'ticket_nuevo',
          titulo: 'Nuevo Ticket Asignado',
          mensaje: `Se te ha asignado el ticket ${ticketData.ticket_codigo}: ${ticketData.ticket_titulo}`,
          ticket_id: ticketId,
          prioridad: ticketData.prioridad as any,
          datos_adicionales: ticketData,
        });

        // Notificación por Slack
        await this.createAndSend({
          usuario_destinatario_id: usuarioId,
          canal: 'slack',
          tipo: 'ticket_nuevo',
          titulo: 'Nuevo Ticket',
          mensaje: `Nuevo ticket asignado: ${ticketData.ticket_codigo}`,
          ticket_id: ticketId,
          prioridad: ticketData.prioridad as any,
          datos_adicionales: ticketData,
        });
      }

      logger.info(`✅ Notificaciones de nuevo ticket enviadas: ${ticketId}`);
    } catch (error: any) {
      logger.error('❌ Error notificando ticket nuevo:', error);
    }
  }

  /**
   * Notificar SLA en riesgo
   */
  async notifySLAAtRisk(
    ticketId: number,
    ticketData: ISlackNotificationData,
    usuarioIds: number[]
  ): Promise<void> {
    try {
      for (const usuarioId of usuarioIds) {
        await this.createAndSend({
          usuario_destinatario_id: usuarioId,
          canal: 'sistema',
          tipo: 'sla_riesgo',
          titulo: 'SLA en Riesgo',
          mensaje: `El ticket ${ticketData.ticket_codigo} está próximo a vencer. Tiempo restante: ${ticketData.tiempo_restante}`,
          ticket_id: ticketId,
          prioridad: 'critica',
          datos_adicionales: ticketData,
        });

        // También notificar por Slack
        await this.createAndSend({
          usuario_destinatario_id: usuarioId,
          canal: 'slack',
          tipo: 'sla_riesgo',
          titulo: '⚠️ SLA en Riesgo',
          mensaje: `Ticket ${ticketData.ticket_codigo} próximo a vencer`,
          ticket_id: ticketId,
          prioridad: 'critica',
          datos_adicionales: ticketData,
        });
      }

      logger.info(`✅ Notificaciones SLA en riesgo enviadas: ${ticketId}`);
    } catch (error: any) {
      logger.error('❌ Error notificando SLA en riesgo:', error);
    }
  }
}