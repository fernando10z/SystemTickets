// src/repositories/NotificationRepository.ts
import { BaseRepository } from './base/BaseRepository';
import { INotification, INotificationCreate } from '@interfaces/INotification';
import { RowDataPacket } from 'mysql2/promise';

export class NotificationRepository extends BaseRepository<INotification> {
  /**
   * Crear nueva notificación
   */
async createNotification(data: INotificationCreate): Promise<number> {
  const notificationData: any = {
    usuario_destinatario_id: data.usuario_destinatario_id,
    canal: data.canal,
    tipo: data.tipo,
    titulo: data.titulo,
    mensaje: data.mensaje,
    datos_adicionales: data.datos_adicionales ? JSON.stringify(data.datos_adicionales) : null,
    ticket_id: data.ticket_id || null,
    prioridad: data.prioridad || 'normal',
    estado: 'pendiente',
    intentos_envio: 0,
  };

  // Filtrar campos con valor null si no son necesarios
  Object.keys(notificationData).forEach(key => {
    if (notificationData[key] === undefined) {
      delete notificationData[key];
    }
  });

  return await this.insert('notificaciones', notificationData);
}

  /**
   * Obtener notificaciones recientes de un usuario
   */
async getRecentByUser(userId: number, limit: number = 20): Promise<any[]> {
  const sanitizedLimit = Math.max(1, Math.min(100, parseInt(String(limit))));

  const [notifications] = await this.query<any[]>(
    `SELECT 
      n.id,
      n.tipo,
      n.titulo,
      n.mensaje,
      n.prioridad,
      n.estado,
      n.fecha_envio,
      n.fecha_lectura,
      n.ticket_id,
      n.datos_adicionales,
      n.created_at,
      CASE WHEN n.fecha_lectura IS NULL THEN TRUE ELSE FALSE END as unread,
      t.codigo as ticket_codigo,
      t.titulo as ticket_titulo
    FROM notificaciones n
    LEFT JOIN tickets t ON n.ticket_id = t.id
    WHERE n.usuario_destinatario_id = ?
    ORDER BY n.created_at DESC
    LIMIT ${sanitizedLimit}`,
    [userId]
  );

  return notifications.map(n => {
    let parsedDatos = null;
    
    // ✅ Manejo robusto de JSON.parse
    if (n.datos_adicionales) {
      try {
        // Si ya es un objeto, devolverlo directamente
        if (typeof n.datos_adicionales === 'object') {
          parsedDatos = n.datos_adicionales;
        } else if (typeof n.datos_adicionales === 'string') {
          // Solo parsear si es string válido
          if (n.datos_adicionales.startsWith('{') || n.datos_adicionales.startsWith('[')) {
            parsedDatos = JSON.parse(n.datos_adicionales);
          } else {
            console.warn(`⚠️ datos_adicionales inválido en notificación ${n.id}: ${n.datos_adicionales}`);
          }
        }
      } catch (error) {
        console.error(`❌ Error parseando datos_adicionales de notificación ${n.id}:`, error);
      }
    }
    
    return {
      ...n,
      datos_adicionales: parsedDatos,
      unread: n.unread === 1,
    };
  });
}

  /**
   * Contar notificaciones no leídas
   */
  async countUnreadByUser(userId: number): Promise<number> {
    const result = await this.queryOne<any>(
      `SELECT COUNT(*) as count
       FROM notificaciones
       WHERE usuario_destinatario_id = ?
       AND fecha_lectura IS NULL
       AND estado = 'enviada'`,
      [userId]
    );

    return result?.count || 0;
  }

  /**
   * Marcar notificación como leída
   */
  async markAsRead(notificationId: number, userId: number): Promise<boolean> {
    const result = await this.execute(
      `UPDATE notificaciones
       SET fecha_lectura = NOW(), estado = 'leida'
       WHERE id = ? AND usuario_destinatario_id = ? AND fecha_lectura IS NULL`,
      [notificationId, userId]
    );

    return result.affectedRows > 0;
  }

  /**
   * Marcar todas las notificaciones como leídas
   */
  async markAllAsRead(userId: number): Promise<boolean> {
    const result = await this.execute(
      `UPDATE notificaciones
       SET fecha_lectura = NOW(), estado = 'leida'
       WHERE usuario_destinatario_id = ? AND fecha_lectura IS NULL`,
      [userId]
    );

    return result.affectedRows > 0;
  }

  /**
   * Actualizar estado de notificación
   */
  async updateStatus(
    notificationId: number,
    estado: string,
    errorMessage?: string,
    slackTs?: string
  ): Promise<boolean> {
    const updateData: any = {
      estado,
      fecha_envio: estado === 'enviada' ? new Date() : null,
      error_mensaje: errorMessage || null,
      slack_ts: slackTs || null,
    };

    // Remover propiedades con valor null para no actualizar campos innecesarios
    Object.keys(updateData).forEach(key => {
      if (updateData[key] === null && key !== 'error_mensaje' && key !== 'slack_ts') {
        delete updateData[key];
      }
    });

    return await this.update('notificaciones', notificationId, updateData);
  }

  /**
   * Incrementar intentos de envío
   */
  async incrementAttempts(notificationId: number): Promise<void> {
    await this.execute(
      `UPDATE notificaciones
       SET intentos_envio = intentos_envio + 1
       WHERE id = ?`,
      [notificationId]
    );
  }

  /**
   * Obtener notificaciones pendientes de enviar
   */
  async getPendingNotifications(limit: number = 50): Promise<any[]> {
    const sanitizedLimit = Math.max(1, Math.min(100, parseInt(String(limit))));

    const [notifications] = await this.query<any[]>(
      `SELECT 
        n.*,
        u.nombre as usuario_nombre,
        u.email as usuario_email,
        u.slack_user_id
      FROM notificaciones n
      INNER JOIN usuarios u ON n.usuario_destinatario_id = u.id
      WHERE n.estado = 'pendiente'
        AND n.intentos_envio < 3
      ORDER BY n.prioridad DESC, n.created_at ASC
      LIMIT ${sanitizedLimit}`,
      []
    );

    return notifications;
  }

  /**
   * Obtener usuario y datos del ticket para notificación
   */
  async getNotificationData(notificationId: number): Promise<any> {
    return await this.queryOne<any>(
      `SELECT 
        n.*,
        u.slack_user_id,
        u.email,
        t.codigo as ticket_codigo,
        t.titulo as ticket_titulo,
        cat.nombre as categoria_nombre,
        a.nombre as area_nombre
      FROM notificaciones n
      INNER JOIN usuarios u ON n.usuario_destinatario_id = u.id
      LEFT JOIN tickets t ON n.ticket_id = t.id
      LEFT JOIN categoria_ticket cat ON t.categoria_id = cat.id
      LEFT JOIN areas a ON t.area_id = a.id
      WHERE n.id = ?`,
      [notificationId]
    );
  }
}