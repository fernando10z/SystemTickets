// src/services/notification/NotificationWorker.ts
import { NotificationRepository } from '@repositories/NotificationRepository';
import { NotificationService } from '@services/notification/NotificationService';
import { logger } from '@utils/logger.util';

export class NotificationWorker {
  private notificationRepository: NotificationRepository;
  private notificationService: NotificationService;
  private isProcessing: boolean = false;

  constructor() {
    this.notificationRepository = new NotificationRepository();
    this.notificationService = new NotificationService();
  }

  /**
   * Procesar notificaciones pendientes
   */
  async processPendingNotifications(): Promise<void> {
    if (this.isProcessing) {
      logger.info('⏳ Ya hay un proceso de notificaciones en ejecución');
      return;
    }

    try {
      this.isProcessing = true;
      const timestamp = new Date().toLocaleTimeString('es-PE');
      logger.info(`🔄 [${timestamp}] Iniciando procesamiento de notificaciones pendientes...`);

      // Obtener notificaciones pendientes
      const pendingNotifications = await this.notificationRepository.getPendingNotifications(50);

      if (pendingNotifications.length === 0) {
        logger.info('✅ No hay notificaciones pendientes');
        return;
      }

      logger.info(`📬 Encontradas ${pendingNotifications.length} notificaciones pendientes:`);
      pendingNotifications.forEach(n => {
        logger.info(`   - ID: ${n.id} | Canal: ${n.canal} | Tipo: ${n.tipo} | Intentos: ${n.intentos_envio}`);
      });

      // Procesar cada notificación
      for (const notification of pendingNotifications) {
        await this.processNotification(notification);
      }

      logger.info('✅ Procesamiento de notificaciones completado');
    } catch (error: any) {
      logger.error('❌ Error procesando notificaciones:', error);
    } finally {
      this.isProcessing = false;
    }
  }

  /**
   * Procesar una notificación individual
   */
  private async processNotification(notification: any): Promise<void> {
    try {
      logger.info(`📤 Procesando notificación #${notification.id} - Canal: ${notification.canal}`);

      // Incrementar intentos
      await this.notificationRepository.incrementAttempts(notification.id);

      // Procesar según el canal
      if (notification.canal === 'slack') {
        await this.processSlackNotification(notification);
      } else if (notification.canal === 'email') {
        await this.processEmailNotification(notification);
      } else if (notification.canal === 'sistema') {
        // Las notificaciones del sistema se marcan como enviadas inmediatamente
        await this.notificationRepository.updateStatus(notification.id, 'enviada');
      }

      logger.info(`✅ Notificación #${notification.id} procesada correctamente`);
    } catch (error: any) {
      logger.error(`❌ Error procesando notificación #${notification.id}:`, error.message);

      // Marcar como fallida si ya tuvo 3 intentos
      if (notification.intentos_envio >= 2) {
        await this.notificationRepository.updateStatus(
          notification.id,
          'fallida',
          error.message
        );
        logger.error(`🚨 Notificación #${notification.id} marcada como fallida después de 3 intentos`);
      }
    }
  }

  /**
   * Procesar notificación de Slack
   */
  private async processSlackNotification(notification: any): Promise<void> {
    const { SlackService } = await import('@services/notification/SlackService');
    const slackService = new SlackService();

    try {
      // ✅ Parsear datos adicionales de forma segura
      let datosAdicionales: any = {};
      
      if (notification.datos_adicionales) {
        // Si ya es un objeto, usarlo directamente
        if (typeof notification.datos_adicionales === 'object') {
          datosAdicionales = notification.datos_adicionales;
          logger.info(`   📦 datos_adicionales ya es objeto`);
        } 
        // Si es string, intentar parsearlo
        else if (typeof notification.datos_adicionales === 'string') {
          // Solo parsear si parece JSON válido
          if (notification.datos_adicionales.startsWith('{') || notification.datos_adicionales.startsWith('[')) {
            try {
              datosAdicionales = JSON.parse(notification.datos_adicionales);
              logger.info(`   📦 datos_adicionales parseado correctamente`);
            } catch (parseError) {
              logger.warn(`   ⚠️ No se pudo parsear datos_adicionales: ${notification.datos_adicionales}`);
            }
          } else {
            logger.warn(`   ⚠️ datos_adicionales no es JSON válido: ${notification.datos_adicionales}`);
          }
        }
      }

      // Construir datos para Slack
      const slackData = {
        ticket_codigo: notification.ticket_codigo || datosAdicionales.ticket_codigo || 'N/A',
        ticket_titulo: notification.ticket_titulo || notification.titulo,
        ticket_url: datosAdicionales.ticket_url || '#',
        prioridad: notification.prioridad || 'normal',
        categoria: datosAdicionales.categoria || 'Sin categoría',
        area_nombre: datosAdicionales.area_nombre || 'Sin área',
        solicitante_nombre: datosAdicionales.solicitante_nombre,
        tecnico_nombre: datosAdicionales.tecnico_nombre,
        sla_respuesta: datosAdicionales.sla_respuesta,
        sla_resolucion: datosAdicionales.sla_resolucion,
        tiempo_restante: datosAdicionales.tiempo_restante,
        fecha_limite: datosAdicionales.fecha_limite,
        solucion: datosAdicionales.solucion,
      };

      logger.info(`   📨 Enviando a Slack - Tipo: ${notification.tipo}`);

      // Enviar según el tipo
      switch (notification.tipo) {
        case 'ticket_nuevo':
          await slackService.notifyNewTicket(slackData);
          break;

        case 'ticket_asignado':
          await slackService.notifyTicketAssigned(slackData, notification.slack_user_id);
          break;

        case 'ticket_resuelto':
          await slackService.notifyTicketResolved(slackData, notification.slack_user_id);
          break;

        case 'sla_riesgo':
          await slackService.notifySlaWarning(slackData, notification.slack_user_id);
          break;

        case 'sla_vencido':
          await slackService.notifySlaBreached(slackData);
          break;

        default:
          // Mensaje genérico
          logger.info(`   📨 Enviando mensaje genérico`);
          if (notification.slack_user_id) {
            await slackService.sendDirectMessage(
              notification.slack_user_id,
              `📬 *${notification.titulo}*\n${notification.mensaje}`
            );
          } else {
            await slackService.sendChannelMessage(
              '#soporte',
              `📬 *${notification.titulo}*\n${notification.mensaje}`
            );
          }
          break;
      }

      // Marcar como enviada
      await this.notificationRepository.updateStatus(notification.id, 'enviada');
      logger.info(`   ✅ Notificación enviada a Slack correctamente`);
    } catch (error: any) {
      logger.error(`   ❌ Error enviando a Slack:`, error.message);
      throw error;
    }
  }

  /**
   * Procesar notificación de Email
   */
  private async processEmailNotification(notification: any): Promise<void> {
    // TODO: Implementar servicio de email
    logger.warn('⚠️ Servicio de email no implementado aún');
    await this.notificationRepository.updateStatus(
      notification.id,
      'fallida',
      'Servicio de email no implementado'
    );
  }
}