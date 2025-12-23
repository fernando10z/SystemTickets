export interface INotification {
  id?: number;
  plantilla_id?: number;
  usuario_destinatario_id: number;
  canal: 'slack' | 'email' | 'sistema' | 'push';
  tipo: string;
  titulo: string;
  mensaje: string;
  datos_adicionales?: any;
  ticket_id?: number;
  prioridad: 'baja' | 'normal' | 'alta' | 'critica';
  estado?: 'pendiente' | 'enviada' | 'fallida' | 'leida';
  fecha_envio?: Date;
  fecha_lectura?: Date;
  intentos_envio?: number;
  error_mensaje?: string;
  slack_ts?: string;
  email_message_id?: string;
  metadata?: any;
  created_at?: Date;
  updated_at?: Date;
}

export interface INotificationCreate {
  usuario_destinatario_id: number;
  canal: 'slack' | 'email' | 'sistema' | 'push';
  tipo: string;
  titulo: string;
  mensaje: string;
  datos_adicionales?: any;
  ticket_id?: number;
  prioridad?: 'baja' | 'normal' | 'alta' | 'critica';
}

export interface INotificationResponse {
  id: number;
  tipo: string;
  titulo: string;
  mensaje: string;
  prioridad: string;
  estado: string;
  fecha_envio: string | null;
  fecha_lectura: string | null;
  ticket_id: number | null;
  unread: boolean;
  created_at: string;
}

export interface ISlackMessage {
  channel: string;
  text: string;
  blocks?: any[];
  thread_ts?: string;
}

export interface ISlackNotificationData {
  ticket_codigo: string;
  ticket_titulo: string;
  ticket_url: string;
  prioridad: string;
  categoria: string;
  solicitante_nombre?: string;
  tecnico_nombre?: string;
  area_nombre?: string;
  sla_respuesta?: string;
  sla_resolucion?: string;
  tiempo_restante?: string;
  fecha_limite?: string;
  solucion?: string;
}