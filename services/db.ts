import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { Employee, TimeRecord, MonthlyClosing, ChangeHistory, DashboardStats } from '@/types';
import { calculateDayRecord, minutesToSignedHM } from '@/utils/time';

// LocalStorage Keys for Fallback
const KEYS = {
  EMPLOYEES: 'pontos_adm_employees',
  RECORDS: 'pontos_adm_records',
  CLOSINGS: 'pontos_adm_closings',
  HISTORY: 'pontos_adm_history',
};

// Helper: Get from localStorage
function getLocal<T>(key: string, defaultValue: T): T {
  if (typeof window === 'undefined') return defaultValue;
  const val = localStorage.getItem(key);
  return val ? JSON.parse(val) : defaultValue;
}

// Helper: Save to localStorage
function setLocal<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(value));
}

// Default Seed Data
const DEFAULT_EMPLOYEES: Employee[] = [
  {
    id: 'emp-1',
    nome: 'Carlos Eduardo Silva',
    cpf: '123.456.789-00',
    cargo: 'Analista de Sistemas',
    data_admissao: '2023-01-15',
    carga_horaria_semana: 44,
    jornada_diaria: '08:00',
    intervalo_padrao: '01:00',
    situacao: 'Ativo',
    observacoes: 'Desenvolvedor focado em soluções administrativas.',
  },
  {
    id: 'emp-2',
    nome: 'Ana Julia Pereira',
    cpf: '987.654.321-11',
    cargo: 'Assistente Administrativo',
    data_admissao: '2023-06-10',
    carga_horaria_semana: 44,
    jornada_diaria: '08:00',
    intervalo_padrao: '01:00',
    situacao: 'Ativo',
    observacoes: 'Auxiliar geral no setor de RH.',
  },
  {
    id: 'emp-3',
    nome: 'Marcos Vinicius Souza',
    cpf: '456.789.123-22',
    cargo: 'Gerente de Contas',
    data_admissao: '2022-03-01',
    carga_horaria_semana: 40,
    jornada_diaria: '08:00',
    intervalo_padrao: '01:00',
    situacao: 'Ativo',
  },
  {
    id: 'emp-4',
    nome: 'Juliana Costa',
    cpf: '321.654.987-33',
    cargo: 'Designer de UX/UI',
    data_admissao: '2024-02-18',
    carga_horaria_semana: 44,
    jornada_diaria: '08:00',
    intervalo_padrao: '01:00',
    situacao: 'Afastado',
    observacoes: 'Afastamento médico temporário.',
  }
];

const DEFAULT_RECORDS: TimeRecord[] = [
  {
    id: 'rec-1',
    employee_id: 'emp-1',
    data: '2026-07-06',
    entrada: '08:00',
    saida_almoco: '12:00',
    retorno_almoco: '13:00',
    saida: '17:35',
    atestado: false,
    declaracao: false,
    falta: false,
    folga: false,
    feriado: false,
    licenca: false,
    horas_trabalhadas_minutos: 515, // 8h35
    saldo_minutos: 35, // +00:35 (expected 480mins)
  },
  {
    id: 'rec-2',
    employee_id: 'emp-2',
    data: '2026-07-06',
    entrada: '08:10',
    saida_almoco: '12:00',
    retorno_almoco: '13:00',
    saida: '17:00',
    atestado: false,
    declaracao: false,
    falta: false,
    folga: false,
    feriado: false,
    licenca: false,
    horas_trabalhadas_minutos: 470, // 7h50
    saldo_minutos: -10, // -00:10
  },
  {
    id: 'rec-3',
    employee_id: 'emp-3',
    data: '2026-07-06',
    entrada: '08:00',
    saida_almoco: '12:00',
    retorno_almoco: '13:00',
    saida: '19:15',
    atestado: false,
    declaracao: false,
    falta: false,
    folga: false,
    feriado: false,
    licenca: false,
    horas_trabalhadas_minutos: 615, // 10h15
    saldo_minutos: 135, // +02:15
  },
  {
    id: 'rec-4',
    employee_id: 'emp-1',
    data: '2026-07-07',
    entrada: '08:00',
    saida_almoco: '12:00',
    retorno_almoco: '13:00',
    saida: '17:00',
    atestado: false,
    declaracao: false,
    falta: false,
    folga: false,
    feriado: false,
    licenca: false,
    horas_trabalhadas_minutos: 480,
    saldo_minutos: 0,
  },
  {
    id: 'rec-5',
    employee_id: 'emp-2',
    data: '2026-07-07',
    atestado: false,
    declaracao: false,
    falta: true,
    folga: false,
    feriado: false,
    licenca: false,
    horas_trabalhadas_minutos: 0,
    saldo_minutos: -480, // -08:00
  },
];

const DEFAULT_HISTORY: ChangeHistory[] = [
  {
    id: 'hist-1',
    data_hora: '2026-07-06T18:00:00Z',
    registro_alterado: 'Registro de Ponto de Carlos Eduardo Silva - 2026-07-06',
    valor_anterior: 'Nenhum',
    valor_novo: 'Entrada: 08:00, Saída: 17:35 (8h35m)',
    motivo: 'Lançamento inicial pelo administrador',
    usuario_responsavel: 'Administrador',
  }
];

export const dbService = {
  // Initialize Local Storage seed data if empty
  initLocalDB() {
    if (typeof window === 'undefined') return;
    if (!localStorage.getItem(KEYS.EMPLOYEES)) {
      setLocal(KEYS.EMPLOYEES, DEFAULT_EMPLOYEES);
    }
    if (!localStorage.getItem(KEYS.RECORDS)) {
      setLocal(KEYS.RECORDS, DEFAULT_RECORDS);
    }
    if (!localStorage.getItem(KEYS.CLOSINGS)) {
      setLocal(KEYS.CLOSINGS, []);
    }
    if (!localStorage.getItem(KEYS.HISTORY)) {
      setLocal(KEYS.HISTORY, DEFAULT_HISTORY);
    }
  },

  // ==========================================
  // EMPLOYEES SERVICES
  // ==========================================
  async getEmployees(): Promise<Employee[]> {
    this.initLocalDB();
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('employees')
        .select('*')
        .order('nome', { ascending: true });
      if (!error && data) return data as Employee[];
      console.error('Supabase getEmployees failed, falling back to local storage', error);
    }
    return getLocal<Employee[]>(KEYS.EMPLOYEES, []);
  },

  async getEmployeeById(id: string): Promise<Employee | null> {
    this.initLocalDB();
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('employees')
        .select('*')
        .eq('id', id)
        .single();
      if (!error && data) return data as Employee;
    }
    const employees = getLocal<Employee[]>(KEYS.EMPLOYEES, []);
    return employees.find(e => e.id === id) || null;
  },

  async createEmployee(employeeData: Omit<Employee, 'id'>): Promise<Employee> {
    this.initLocalDB();
    const newEmployee: Employee = {
      ...employeeData,
      id: isSupabaseConfigured ? undefined as any : 'emp-' + Date.now(),
      created_at: new Date().toISOString(),
    };

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('employees')
        .insert([newEmployee])
        .select()
        .single();
      if (!error && data) {
        // Log history
        await this.addHistory({
          registro_alterado: `Funcionário Cadastrado: ${employeeData.nome}`,
          valor_anterior: null,
          valor_novo: employeeData,
          motivo: 'Inclusão de novo colaborador no sistema',
        });
        return data as Employee;
      }
      console.error('Supabase createEmployee failed, trying local', error);
    }

    const employees = getLocal<Employee[]>(KEYS.EMPLOYEES, []);
    newEmployee.id = 'emp-' + Date.now();
    employees.push(newEmployee);
    setLocal(KEYS.EMPLOYEES, employees);

    await this.addHistory({
      registro_alterado: `Funcionário Cadastrado (Local): ${employeeData.nome}`,
      valor_anterior: null,
      valor_novo: employeeData,
      motivo: 'Inclusão de novo colaborador no sistema',
    });

    return newEmployee;
  },

  async updateEmployee(id: string, updatedFields: Partial<Employee>): Promise<Employee> {
    this.initLocalDB();
    const oldEmployee = await this.getEmployeeById(id);

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('employees')
        .update(updatedFields)
        .eq('id', id)
        .select()
        .single();
      if (!error && data) {
        await this.addHistory({
          registro_alterado: `Funcionário Atualizado: ${data.nome}`,
          valor_anterior: oldEmployee,
          valor_novo: updatedFields,
          motivo: 'Edição cadastral',
        });
        return data as Employee;
      }
      console.error('Supabase updateEmployee failed, trying local', error);
    }

    const employees = getLocal<Employee[]>(KEYS.EMPLOYEES, []);
    const idx = employees.findIndex(e => e.id === id);
    if (idx === -1) throw new Error('Funcionário não encontrado');

    const updated = { ...employees[idx], ...updatedFields };
    employees[idx] = updated;
    setLocal(KEYS.EMPLOYEES, employees);

    await this.addHistory({
      registro_alterado: `Funcionário Atualizado (Local): ${updated.nome}`,
      valor_anterior: oldEmployee,
      valor_novo: updatedFields,
      motivo: 'Edição cadastral',
    });

    return updated;
  },

  // ==========================================
  // TIME RECORDS SERVICES
  // ==========================================
  async getTimeRecords(filters?: {
    employeeId?: string;
    startDate?: string;
    endDate?: string;
  }): Promise<TimeRecord[]> {
    this.initLocalDB();
    if (isSupabaseConfigured && supabase) {
      let query = supabase.from('time_records').select('*');
      if (filters?.employeeId) query = query.eq('employee_id', filters.employeeId);
      if (filters?.startDate) query = query.gte('data', filters.startDate);
      if (filters?.endDate) query = query.lte('data', filters.endDate);

      const { data, error } = await query.order('data', { ascending: true });
      if (!error && data) return data as TimeRecord[];
      console.error('Supabase getTimeRecords failed, trying local', error);
    }

    let records = getLocal<TimeRecord[]>(KEYS.RECORDS, []);
    if (filters?.employeeId) {
      records = records.filter(r => r.employee_id === filters.employeeId);
    }
    if (filters?.startDate) {
      records = records.filter(r => r.data >= filters.startDate!);
    }
    if (filters?.endDate) {
      records = records.filter(r => r.data <= filters.endDate!);
    }
    return records.sort((a, b) => a.data.localeCompare(b.data));
  },

  async getTimeRecordByEmployeeAndDate(employeeId: string, dataStr: string): Promise<TimeRecord | null> {
    this.initLocalDB();
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('time_records')
        .select('*')
        .eq('employee_id', employeeId)
        .eq('data', dataStr)
        .maybeSingle();
      if (!error && data) return data as TimeRecord;
    }
    const records = getLocal<TimeRecord[]>(KEYS.RECORDS, []);
    return records.find(r => r.employee_id === employeeId && r.data === dataStr) || null;
  },

  async upsertTimeRecord(
    recordData: Omit<TimeRecord, 'id' | 'horas_trabalhadas_minutos' | 'saldo_minutos'> & {
      id?: string;
      horas_trabalhadas_minutos?: number;
      saldo_minutos?: number;
    },
    motivoAlteracao: string = 'Lançamento manual de ponto pelo Administrador'
  ): Promise<TimeRecord> {
    this.initLocalDB();

    // 1. Get employee info to extract daily work schedule (jornada_diaria)
    const emp = await this.getEmployeeById(recordData.employee_id);
    if (!emp) throw new Error('Funcionário não cadastrado.');

    // 2. Check if the month competency is locked
    const competencia = recordData.data.substring(0, 7); // "YYYY-MM"
    const locked = await this.isCompetenciaLocked(recordData.employee_id, competencia);
    if (locked) {
      throw new Error(`Esta folha de ponto está bloqueada porque a competência ${competencia} já foi fechada.`);
    }

    // 3. Compute calculations
    const calculations = calculateDayRecord({
      entrada: recordData.entrada,
      saida_almoco: recordData.saida_almoco,
      retorno_almoco: recordData.retorno_almoco,
      saida: recordData.saida,
      jornada_diaria: emp.jornada_diaria,
      atestado: recordData.atestado,
      declaracao: recordData.declaracao,
      falta: recordData.falta,
      folga: recordData.folga,
      feriado: recordData.feriado,
      licenca: recordData.licenca,
    });

    const fullRecord: Omit<TimeRecord, 'id'> & { id?: string } = {
      ...recordData,
      horas_trabalhadas_minutos: calculations.horas_trabalhadas_minutos,
      saldo_minutos: calculations.saldo_minutos,
    };

    // Keep track of the old value for logs
    const oldRecord = await this.getTimeRecordByEmployeeAndDate(recordData.employee_id, recordData.data);

    if (isSupabaseConfigured && supabase) {
      let result;
      if (oldRecord) {
        const { data, error } = await supabase
          .from('time_records')
          .update(fullRecord)
          .eq('id', oldRecord.id)
          .select()
          .single();
        if (error) throw error;
        result = data;
      } else {
        const { data, error } = await supabase
          .from('time_records')
          .insert([fullRecord])
          .select()
          .single();
        if (error) throw error;
        result = data;
      }

      await this.addHistory({
        registro_alterado: `Ponto de ${emp.nome} - Dia ${recordData.data}`,
        valor_anterior: oldRecord ? `Entrada: ${oldRecord.entrada || '--'}, Saída: ${oldRecord.saida || '--'}, Saldo: ${minutesToSignedHM(oldRecord.saldo_minutos)}` : 'Nenhum',
        valor_novo: `Entrada: ${recordData.entrada || '--'}, Saída: ${recordData.saida || '--'}, Saldo: ${minutesToSignedHM(calculations.saldo_minutos)}`,
        motivo: motivoAlteracao,
      });

      return result as TimeRecord;
    }

    // Local Storage Flow
    const records = getLocal<TimeRecord[]>(KEYS.RECORDS, []);
    let savedRecord: TimeRecord;

    if (oldRecord) {
      const idx = records.findIndex(r => r.id === oldRecord.id);
      savedRecord = {
        ...oldRecord,
        ...fullRecord,
        id: oldRecord.id,
      };
      records[idx] = savedRecord;
    } else {
      savedRecord = {
        ...fullRecord,
        id: 'rec-' + Date.now(),
      } as TimeRecord;
      records.push(savedRecord);
    }

    setLocal(KEYS.RECORDS, records);

    await this.addHistory({
      registro_alterado: `Ponto (Local) de ${emp.nome} - Dia ${recordData.data}`,
      valor_anterior: oldRecord ? `Entrada: ${oldRecord.entrada || '--'}, Saída: ${oldRecord.saida || '--'}, Saldo: ${minutesToSignedHM(oldRecord.saldo_minutos)}` : 'Nenhum',
      valor_novo: `Entrada: ${recordData.entrada || '--'}, Saída: ${recordData.saida || '--'}, Saldo: ${minutesToSignedHM(calculations.saldo_minutos)}`,
      motivo: motivoAlteracao,
    });

    return savedRecord;
  },

  // ==========================================
  // CLOSINGS & COMPETENCY SERVICES
  // ==========================================
  async getClosings(competencia?: string): Promise<MonthlyClosing[]> {
    this.initLocalDB();
    if (isSupabaseConfigured && supabase) {
      let query = supabase.from('monthly_closings').select('*');
      if (competencia) query = query.eq('competencia', competencia);
      const { data, error } = await query;
      if (!error && data) return data as MonthlyClosing[];
    }
    let closings = getLocal<MonthlyClosing[]>(KEYS.CLOSINGS, []);
    if (competencia) {
      closings = closings.filter(c => c.competencia === competencia);
    }
    return closings;
  },

  async isCompetenciaLocked(employeeId: string, competencia: string): Promise<boolean> {
    const closings = await this.getClosings(competencia);
    const hasClosing = closings.some(c => c.employee_id === employeeId && c.bloqueado);
    return hasClosing;
  },

  async closeCompetencia(competencia: string): Promise<MonthlyClosing[]> {
    this.initLocalDB();
    const employees = await this.getEmployees();
    const activeEmployees = employees.filter(e => e.situacao === 'Ativo');

    const createdClosings: MonthlyClosing[] = [];

    // Parse start and end date for that month
    const [yearStr, monthStr] = competencia.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const startDate = `${competencia}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${competencia}-${String(lastDay).padStart(2, '0')}`;

    for (const emp of activeEmployees) {
      // Get all records for this employee in the month
      const records = await this.getTimeRecords({
        employeeId: emp.id,
        startDate,
        endDate,
      });

      let totalHoras = 0;
      let totalExtras = 0;
      let totalNegativas = 0;
      let bancoHoras = 0;
      let atrasos = 0;
      let faltas = 0;

      records.forEach(r => {
        totalHoras += r.horas_trabalhadas_minutos;
        bancoHoras += r.saldo_minutos;

        if (r.saldo_minutos > 0) {
          totalExtras += r.saldo_minutos;
        } else if (r.saldo_minutos < 0) {
          totalNegativas += Math.abs(r.saldo_minutos);
        }

        if (r.falta) {
          faltas += 1;
        }

        // Delay checking
        const expected = 480; // approximate
        if (!r.falta && !r.folga && !r.feriado && !r.atestado && r.horas_trabalhadas_minutos < expected && r.horas_trabalhadas_minutos > 0) {
          atrasos += 1;
        }
      });

      const closing: MonthlyClosing = {
        id: isSupabaseConfigured ? (undefined as any) : 'close-' + emp.id + '-' + competencia,
        competencia,
        employee_id: emp.id,
        total_horas_minutos: totalHoras,
        total_extras_minutos: totalExtras,
        total_negativas_minutos: totalNegativas,
        banco_horas_acumulado_minutos: bancoHoras,
        quantidade_atrasos: atrasos,
        quantidade_faltas: faltas,
        bloqueado: true,
        fechado_em: new Date().toISOString(),
        fechado_por: 'Administrador',
      };

      if (isSupabaseConfigured && supabase) {
        // Clear previous closing for this month/employee if exists (idempotent closing)
        await supabase
          .from('monthly_closings')
          .delete()
          .eq('employee_id', emp.id)
          .eq('competencia', competencia);

        const { data, error } = await supabase
          .from('monthly_closings')
          .insert([closing])
          .select()
          .single();

        if (!error && data) {
          createdClosings.push(data as MonthlyClosing);
        } else {
          console.error('Supabase closing insert failed', error);
        }
      } else {
        // Local Flow
        const closings = getLocal<MonthlyClosing[]>(KEYS.CLOSINGS, []);
        // Remove existing if matching
        const filtered = closings.filter(c => !(c.employee_id === emp.id && c.competencia === competencia));
        closing.id = 'close-' + emp.id + '-' + competencia;
        filtered.push(closing);
        setLocal(KEYS.CLOSINGS, filtered);
        createdClosings.push(closing);
      }
    }

    await this.addHistory({
      registro_alterado: `Fechamento Mensal de Competência: ${competencia}`,
      valor_anterior: 'Aberto para edições',
      valor_novo: `Fechado e Bloqueado para ${activeEmployees.length} colaboradores`,
      motivo: 'Encerramento mensal e consolidação de horas',
    });

    return createdClosings;
  },

  async unlockCompetenciaForEmployee(employeeId: string, competencia: string, motivo: string): Promise<void> {
    const emp = await this.getEmployeeById(employeeId);
    const nomeEmp = emp ? emp.nome : employeeId;

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('monthly_closings')
        .delete()
        .eq('employee_id', employeeId)
        .eq('competencia', competencia);
      if (error) throw error;
    } else {
      const closings = getLocal<MonthlyClosing[]>(KEYS.CLOSINGS, []);
      const filtered = closings.filter(c => !(c.employee_id === employeeId && c.competencia === competencia));
      setLocal(KEYS.CLOSINGS, filtered);
    }

    await this.addHistory({
      registro_alterado: `Reabertura de Competência: ${competencia} - Colaborador: ${nomeEmp}`,
      valor_anterior: 'Bloqueado',
      valor_novo: 'Aberto para edições administrativas',
      motivo: motivo,
    });
  },

  // ==========================================
  // HISTORY SERVICES
  // ==========================================
  async getHistory(): Promise<ChangeHistory[]> {
    this.initLocalDB();
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('change_history')
        .select('*')
        .order('data_hora', { ascending: false });
      if (!error && data) return data as ChangeHistory[];
    }
    return getLocal<ChangeHistory[]>(KEYS.HISTORY, []).sort((a, b) => b.data_hora.localeCompare(a.data_hora));
  },

  async addHistory(log: {
    registro_alterado: string;
    valor_anterior: any;
    valor_novo: any;
    motivo: string;
  }): Promise<ChangeHistory> {
    this.initLocalDB();
    const newLog: ChangeHistory = {
      id: isSupabaseConfigured ? undefined as any : 'hist-' + Date.now(),
      data_hora: new Date().toISOString(),
      registro_alterado: log.registro_alterado,
      valor_anterior: typeof log.valor_anterior === 'object' ? JSON.stringify(log.valor_anterior) : log.valor_anterior,
      valor_novo: typeof log.valor_novo === 'object' ? JSON.stringify(log.valor_novo) : log.valor_novo,
      motivo: log.motivo,
      usuario_responsavel: 'Administrador',
    };

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('change_history')
        .insert([newLog])
        .select()
        .single();
      if (!error && data) return data as ChangeHistory;
    }

    const history = getLocal<ChangeHistory[]>(KEYS.HISTORY, []);
    newLog.id = 'hist-' + Date.now();
    history.push(newLog);
    setLocal(KEYS.HISTORY, history);
    return newLog;
  },

  // ==========================================
  // DASHBOARD & STATS SERVICES
  // ==========================================
  async getDashboardStats(competencia: string): Promise<DashboardStats> {
    this.initLocalDB();
    const employees = await this.getEmployees();
    const activeList = employees.filter(e => e.situacao === 'Ativo');
    const absentList = employees.filter(e => e.situacao === 'Afastado');

    // Fetch monthly records for competency
    const [yearStr, monthStr] = competencia.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10);
    const startDate = `${competencia}-01`;
    const lastDay = new Date(year, month, 0).getDate();
    const endDate = `${competencia}-${String(lastDay).padStart(2, '0')}`;

    const records = await this.getTimeRecords({
      startDate,
      endDate,
    });

    let positiveMinutes = 0;
    let negativeMinutes = 0;
    let bancoTotal = 0;
    let delays = 0;
    let absences = 0;

    records.forEach(r => {
      // Calculate banco de horas
      bancoTotal += r.saldo_minutos;
      if (r.saldo_minutos > 0) {
        positiveMinutes += r.saldo_minutos;
      } else if (r.saldo_minutos < 0) {
        negativeMinutes += Math.abs(r.saldo_minutos);
      }

      if (r.falta) {
        absences += 1;
      }

      // Delays calculation (worked less than expected on regular days)
      const expected = 480; // default 8 hours in minutes
      if (!r.falta && !r.folga && !r.feriado && !r.atestado && r.horas_trabalhadas_minutos < expected && r.horas_trabalhadas_minutos > 0) {
        delays += 1;
      }
    });

    // Translate competency code to Portuguese Month Name (e.g., "2026-07" -> "Julho / 2026")
    const meses = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    const monthIndex = month - 1;
    const formattedCompetencia = `${meses[monthIndex]} / ${year}`;

    return {
      funcionariosAtivos: activeList.length,
      funcionariosAfastados: absentList.length,
      competenciaAtual: formattedCompetencia,
      horasPositivasMinutos: positiveMinutes,
      horasNegativasMinutos: negativeMinutes,
      bancoHorasTotalMinutos: bancoTotal,
      horasExtrasMinutos: positiveMinutes, // extra hours represent the positive surplus
      quantidadeAtrasos: delays,
      quantidadeFaltas: absences,
    };
  }
};
