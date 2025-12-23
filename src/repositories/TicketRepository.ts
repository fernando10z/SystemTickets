import { BaseRepository } from '@repositories/base/BaseRepository';
import { RowDataPacket, ResultSetHeader } from 'mysql2/promise';

export interface Ticket extends RowDataPacket {
  id: number;
  codigo: string;
  titulo: string;
  descripcion: string;
  tipo_ticket_id: number;
  categoria_id: number;
  subcategoria_id?: number;
  prioridad_id: number;
  urgencia_id: number;
  impacto_id: number;
  estado_id: number;
  solicitante_id: number;
  tecnico_asignado_id?: number;
  area_solicitante_id: number;
  origen?: string;
  clasificacion_ia?: string;
  fecha_primera_respuesta?: Date;
  tiempo_respuesta_minutos?: number;
  created_at: Date;
  updated_at: Date;
}

export class TicketRepository extends BaseRepository<Ticket> {
  /**
   * Crear ticket
   */
async create(data: any): Promise<number> {
  try {
    const sql = `
      INSERT INTO tickets (
        codigo, titulo, descripcion, tipo_ticket_id, categoria_id,
        subcategoria_id, prioridad_id, urgencia_id, impacto_id,
        estado_id, solicitante_id, area_solicitante_id, origen,
        clasificacion_ia
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    // Sanitizar: convertir undefined a null
    const sanitize = (val: any) => val === undefined ? null : val;

    const params = [
      sanitize(data.codigo),
      sanitize(data.titulo),
      sanitize(data.descripcion),
      sanitize(data.tipo_ticket_id),
      sanitize(data.categoria_id),
      sanitize(data.subcategoria_id),
      sanitize(data.prioridad_id),
      sanitize(data.urgencia_id),
      sanitize(data.impacto_id),
      sanitize(data.estado_id) || 1,
      sanitize(data.solicitante_id),
      sanitize(data.area_solicitante_id),
      sanitize(data.origen) || 'web',
      sanitize(data.clasificacion_ia),
    ];

    // Debug: mostrar qué parámetros se están enviando
    console.log('📝 Parámetros INSERT:', params.map((p, i) => `[${i}]: ${p}`));

    const [result] = await this.pool.execute<ResultSetHeader>(sql, params);
    return result.insertId;
  } catch (error: any) {
    console.error('Error al crear ticket:', error);
    throw error;
  }
}

  /**
   * Buscar ticket por ID con joins
   */
  async findTicketById(id: number): Promise<Ticket | null> {
    const sql = `
      SELECT 
        t.*,
        tt.nombre as tipo_ticket_nombre,
        c.nombre as categoria_nombre,
        p.nombre as prioridad_nombre,
        p.nivel as prioridad_nivel,
        u.nombre as urgencia_nombre,
        i.nombre as impacto_nombre,
        e.nombre as estado_nombre,
        CONCAT(s.nombre, ' ', s.apellido) as solicitante_nombre,
        s.email as solicitante_email,
        CONCAT(tec.nombre, ' ', tec.apellido) as tecnico_nombre,
        a.nombre as area_nombre,
        CASE 
          WHEN sla.fecha_limite_resolucion IS NULL THEN 'EN_TIEMPO'
          WHEN NOW() > sla.fecha_limite_resolucion THEN 'VENCIDO'
          WHEN NOW() > DATE_SUB(sla.fecha_limite_resolucion, INTERVAL 2 HOUR) THEN 'PROXIMO_A_VENCER'
          ELSE 'EN_TIEMPO'
        END as sla_status
      FROM tickets t
      INNER JOIN tipo_ticket tt ON t.tipo_ticket_id = tt.id
      INNER JOIN categoria_ticket c ON t.categoria_id = c.id
      INNER JOIN prioridad p ON t.prioridad_id = p.id
      INNER JOIN urgencia u ON t.urgencia_id = u.id
      INNER JOIN impacto i ON t.impacto_id = i.id
      INNER JOIN estado_ticket e ON t.estado_id = e.id
      INNER JOIN usuarios s ON t.solicitante_id = s.id
      LEFT JOIN usuarios tec ON t.tecnico_asignado_id = tec.id
      INNER JOIN areas a ON t.area_solicitante_id = a.id
      LEFT JOIN sla_seguimiento sla ON t.id = sla.ticket_id
      WHERE t.id = ?
      LIMIT 1
    `;

    return this.queryOne<Ticket>(sql, [id]);
  }

  /**
   * Buscar tickets con filtros y paginación
   * ✅ CORREGIDO: Sin campo 'activo', LIMIT/OFFSET interpolados
   */
  async findAllTickets(filters: any): Promise<{ tickets: Ticket[]; total: number; page: number; limit: number; totalPages: number }> {
    try {
      // ✅ Convertir a enteros
      const page = parseInt(String(filters.page), 10) || 1;
      const limit = parseInt(String(filters.limit), 10) || 25;
      const offset = (page - 1) * limit;

      // ✅ SIN 't.activo = 1' - la tabla tickets NO tiene ese campo
      let whereConditions: string[] = ['1=1'];
      let params: any[] = [];

      if (filters.estado_id) {
        whereConditions.push('t.estado_id = ?');
        params.push(parseInt(String(filters.estado_id), 10));
      }

      if (filters.prioridad_id) {
        whereConditions.push('t.prioridad_id = ?');
        params.push(parseInt(String(filters.prioridad_id), 10));
      }

      if (filters.categoria_id) {
        whereConditions.push('t.categoria_id = ?');
        params.push(parseInt(String(filters.categoria_id), 10));
      }

      if (filters.tipo_ticket_id) {
        whereConditions.push('t.tipo_ticket_id = ?');
        params.push(parseInt(String(filters.tipo_ticket_id), 10));
      }

      if (filters.solicitante_id) {
        whereConditions.push('t.solicitante_id = ?');
        params.push(parseInt(String(filters.solicitante_id), 10));
      }

      if (filters.tecnico_asignado_id) {
        whereConditions.push('t.tecnico_asignado_id = ?');
        params.push(parseInt(String(filters.tecnico_asignado_id), 10));
      }

      if (filters.area_solicitante_id) {
        whereConditions.push('t.area_solicitante_id = ?');
        params.push(parseInt(String(filters.area_solicitante_id), 10));
      }

      if (filters.search) {
        whereConditions.push('(t.codigo LIKE ? OR t.titulo LIKE ? OR t.descripcion LIKE ?)');
        const searchTerm = `%${filters.search}%`;
        params.push(searchTerm, searchTerm, searchTerm);
      }

      if (filters.fecha_inicio) {
        whereConditions.push('DATE(t.created_at) >= ?');
        params.push(filters.fecha_inicio);
      }

      if (filters.fecha_fin) {
        whereConditions.push('DATE(t.created_at) <= ?');
        params.push(filters.fecha_fin);
      }

      const whereClause = whereConditions.join(' AND ');

      // Contar total (sin LIMIT/OFFSET)
      const countSql = `SELECT COUNT(*) as total FROM tickets t WHERE ${whereClause}`;
      const countResult = await this.queryOne<{ total: number }>(countSql, params);
      const total = countResult?.total || 0;

      // ✅ Obtener tickets - LIMIT/OFFSET interpolados directamente (no placeholders)
      const sql = `
        SELECT 
          t.*,
          tt.nombre as tipo_ticket_nombre,
          c.nombre as categoria_nombre,
          p.nombre as prioridad_nombre,
          p.nivel as prioridad_nivel,
          e.nombre as estado_nombre,
          CONCAT(s.nombre, ' ', s.apellido) as solicitante_nombre,
          CONCAT(tec.nombre, ' ', tec.apellido) as tecnico_nombre,
          a.nombre as area_nombre,
          CASE 
            WHEN sla.fecha_limite_resolucion IS NULL THEN 'EN_TIEMPO'
            WHEN NOW() > sla.fecha_limite_resolucion THEN 'VENCIDO'
            WHEN NOW() > DATE_SUB(sla.fecha_limite_resolucion, INTERVAL 2 HOUR) THEN 'PROXIMO_A_VENCER'
            ELSE 'EN_TIEMPO'
          END as sla_status
        FROM tickets t
        INNER JOIN tipo_ticket tt ON t.tipo_ticket_id = tt.id
        INNER JOIN categoria_ticket c ON t.categoria_id = c.id
        INNER JOIN prioridad p ON t.prioridad_id = p.id
        INNER JOIN estado_ticket e ON t.estado_id = e.id
        INNER JOIN usuarios s ON t.solicitante_id = s.id
        INNER JOIN areas a ON t.area_solicitante_id = a.id
        LEFT JOIN usuarios tec ON t.tecnico_asignado_id = tec.id
        LEFT JOIN sla_seguimiento sla ON t.id = sla.ticket_id
        WHERE ${whereClause}
        ORDER BY t.created_at DESC
        LIMIT ${limit} OFFSET ${offset}
      `;

      // ✅ Usar query() en lugar de execute() para interpolación
      const [tickets] = await this.query<Ticket[]>(sql, params);

      return { 
        tickets, 
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      };
    } catch (error: any) {
      console.error('Error en findAllTickets:', error);
      throw error;
    }
  }

  /**
   * Actualizar estado del ticket
   */
  async updateStatus(ticketId: number, estadoId: number): Promise<boolean> {
    const sql = `
      UPDATE tickets 
      SET estado_id = ?, updated_at = NOW()
      WHERE id = ?
    `;
    const result = await this.execute(sql, [estadoId, ticketId]);
    return result.affectedRows > 0;
  }

  /**
   * Actualizar asignación de técnico
   */
  async updateAssignment(ticketId: number, tecnicoId: number): Promise<boolean> {
    const sql = `
      UPDATE tickets 
      SET tecnico_asignado_id = ?, 
          fecha_asignacion = NOW(),
          estado_id = CASE WHEN estado_id = 1 THEN 2 ELSE estado_id END,
          updated_at = NOW()
      WHERE id = ?
    `;
    const result = await this.execute(sql, [tecnicoId, ticketId]);
    return result.affectedRows > 0;
  }

  /**
   * Agregar comentario
   */
  async addComment(ticketId: number, data: any): Promise<number> {
    const sql = `
      INSERT INTO ticket_comentarios 
      (ticket_id, usuario_id, comentario, es_interno, es_solucion)
      VALUES (?, ?, ?, ?, ?)
    `;
    const result = await this.execute(sql, [
      ticketId,
      data.usuario_id,
      data.comentario,
      data.es_interno || false,
      data.es_solucion || false,
    ]);
    return result.insertId;
  }

  /**
   * Obtener comentarios de un ticket
   */
  async getComments(ticketId: number): Promise<any[]> {
    const sql = `
      SELECT 
        tc.*,
        CONCAT(u.nombre, ' ', u.apellido) as autor_nombre,
        u.avatar_url as autor_avatar
      FROM ticket_comentarios tc
      INNER JOIN usuarios u ON tc.usuario_id = u.id
      WHERE tc.ticket_id = ?
      ORDER BY tc.created_at ASC
    `;
    const [rows] = await this.query<any[]>(sql, [ticketId]);
    return rows;
  }

  /**
   * Agregar entrada al historial
   */
  async addHistory(ticketId: number, data: any): Promise<number> {
    const sql = `
      INSERT INTO ticket_historial 
      (ticket_id, usuario_id, accion, campo_modificado, valor_anterior, valor_nuevo, descripcion)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    const result = await this.execute(sql, [
      ticketId,
      data.usuario_id,
      data.accion,
      data.campo_modificado || null,
      data.valor_anterior || null,
      data.valor_nuevo || null,
      data.descripcion || null,
    ]);
    return result.insertId;
  }

  /**
   * Obtener historial de un ticket
   */
  async getHistory(ticketId: number): Promise<any[]> {
    const sql = `
      SELECT 
        th.*,
        CONCAT(u.nombre, ' ', u.apellido) as usuario_nombre
      FROM ticket_historial th
      LEFT JOIN usuarios u ON th.usuario_id = u.id
      WHERE th.ticket_id = ?
      ORDER BY th.created_at ASC
    `;
    const [rows] = await this.query<any[]>(sql, [ticketId]);
    return rows;
  }

  /**
   * Buscar tickets similares por texto
   * ✅ CORREGIDO: Sin campo 'activo'
   */
  async findSimilar(titulo: string, descripcion: string, limit: number = 5): Promise<Ticket[]> {
    const searchText = `${titulo} ${descripcion}`;
    const limitInt = parseInt(String(limit), 10);
    
    const sql = `
      SELECT t.*, 
        MATCH(t.titulo, t.descripcion) AGAINST(? IN NATURAL LANGUAGE MODE) as relevance
      FROM tickets t
      WHERE MATCH(t.titulo, t.descripcion) AGAINST(? IN NATURAL LANGUAGE MODE)
      ORDER BY relevance DESC
      LIMIT ${limitInt}
    `;
    
    const [rows] = await this.query<Ticket[]>(sql, [searchText, searchText]);
    return rows;
  }

  /**
   * Buscar por palabras clave
   */
  async searchByKeywords(keywords: string[], limit: number = 10): Promise<Ticket[]> {
    if (!keywords.length) return [];

    const limitInt = parseInt(String(limit), 10);
    const likeConditions = keywords.map(() => '(t.titulo LIKE ? OR t.descripcion LIKE ?)').join(' OR ');
    const params = keywords.flatMap(k => [`%${k}%`, `%${k}%`]);

    const sql = `
      SELECT t.*, e.nombre as estado_nombre, p.nombre as prioridad_nombre
      FROM tickets t
      INNER JOIN estado_ticket e ON t.estado_id = e.id
      INNER JOIN prioridad p ON t.prioridad_id = p.id
      WHERE ${likeConditions}
      ORDER BY t.created_at DESC
      LIMIT ${limitInt}
    `;

    const [rows] = await this.query<Ticket[]>(sql, params);
    return rows;
  }

  /**
   * Obtener estadísticas de tickets
   */
  async getTicketStats(): Promise<any> {
    const sql = `
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN estado_id = 1 THEN 1 ELSE 0 END) as nuevos,
        SUM(CASE WHEN estado_id = 2 THEN 1 ELSE 0 END) as asignados,
        SUM(CASE WHEN estado_id IN (3,4) THEN 1 ELSE 0 END) as en_progreso,
        SUM(CASE WHEN estado_id = 5 THEN 1 ELSE 0 END) as resueltos,
        SUM(CASE WHEN estado_id = 6 THEN 1 ELSE 0 END) as cerrados
      FROM tickets
    `;
    return this.queryOne<any>(sql);
  }
}