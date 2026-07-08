// Types for PONTOS ADM

export interface Employee {
  id: string;
  nome: string;
  cpf: string;
  cargo: string;
  data_admissao: string; // ISO date YYYY-MM-DD
  carga_horaria_semana: number; // e.g., 44
  jornada_diaria: string; // e.g., "08:00"
  intervalo_padrao: string; // e.g., "01:00"
  situacao: 'Ativo' | 'Afastado' | 'Inativo';
  observacoes?: string;
  created_at?: string;
}

export interface TimeRecord {
  id: string;
  employee_id: string;
  data: string; // ISO date YYYY-MM-DD
  entrada?: string; // "HH:MM"
  saida_almoco?: string; // "HH:MM"
  retorno_almoco?: string; // "HH:MM"
  saida?: string; // "HH:MM"
  observacoes?: string;
  atestado: boolean;
  declaracao: boolean;
  falta: boolean;
  folga: boolean;
  feriado: boolean;
  licenca: boolean;
  horas_trabalhadas_minutos: number; // total minutes worked
  saldo_minutos: number; // positive or negative variance in minutes relative to jornada_diaria
  created_at?: string;
}

export interface MonthlyClosing {
  id: string;
  competencia: string; // "YYYY-MM"
  employee_id: string;
  total_horas_minutos: number;
  total_extras_minutos: number;
  total_negativas_minutos: number;
  banco_horas_acumulado_minutos: number;
  quantidade_atrasos: number;
  quantidade_faltas: number;
  bloqueado: boolean;
  fechado_em: string;
  fechado_por: string;
}

export interface ChangeHistory {
  id: string;
  data_hora: string;
  registro_alterado: string;
  valor_anterior: any;
  valor_novo: any;
  motivo: string;
  usuario_responsavel: string;
}

export interface DashboardStats {
  funcionariosAtivos: number;
  funcionariosAfastados: number;
  competenciaAtual: string; // "MMMM / YYYY"
  horasPositivasMinutos: number;
  horasNegativasMinutos: number;
  bancoHorasTotalMinutos: number;
  horasExtrasMinutos: number;
  quantidadeAtrasos: number;
  quantidadeFaltas: number;
}
