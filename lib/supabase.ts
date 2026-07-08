import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

// Initialize Supabase client if URL and Key are available
export const supabase = supabaseUrl && supabaseAnonKey 
  ? createClient(supabaseUrl, supabaseAnonKey) 
  : null;

export interface Employee {
  id: string;
  name: string;
  email: string;
  role: string;
  department: string;
  hourly_rate: number;
  avatar_url?: string;
  status: "Active" | "Inactive";
  created_at: string;
}

export interface BreakRecord {
  start: string;
  end?: string;
}

export interface TimeRecord {
  id: string;
  employee_id: string;
  clock_in: string;
  clock_out?: string;
  notes?: string;
  breaks: BreakRecord[];
  total_hours?: number;
  status: "Active" | "Completed";
  location_in?: string;
  location_out?: string;
}

// Timezone-safe Date/Time helpers to ensure no browser-specific timezone shifts
function combineDateAndTime(dateStr: string, timeStr: string | null): string | undefined {
  if (!timeStr) return undefined;
  const cleanTime = timeStr.substring(0, 5); // Ensure HH:MM format
  return `${dateStr}T${cleanTime}:00.000Z`;
}

function formatTime(isoString: string | undefined): string | null {
  if (!isoString) return null;
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return null;
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

function formatDate(isoString: string | undefined): string {
  if (!isoString) return new Date().toISOString().split('T')[0];
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return new Date().toISOString().split('T')[0];
  const pad = (num: number) => String(num).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function getAvatarSeed(name: string): string {
  const sum = name.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const seeds = [
    "1534528741775-53994a69daeb", // Women 1
    "1507003211169-0a1dd7228f2d", // Men 1
    "1494790108377-be9c29b29330", // Women 2
    "1500648767791-00dcc994a43e", // Men 2
    "1544005313-94ddf0286df2", // Women 3
    "1506794778202-cad84cf45f1d", // Men 3
  ];
  return seeds[sum % seeds.length];
}

const DEFAULT_EMPLOYEES: Employee[] = [
  {
    id: "e1aa7c04-f584-486a-8ff4-399a9cf588a1",
    name: "Ana Silva",
    email: "ana.silva@company.com",
    role: "Software Engineer",
    department: "Engineering",
    hourly_rate: 45.0,
    avatar_url: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150",
    status: "Active",
    created_at: new Date().toISOString(),
  },
  {
    id: "e2aa7c04-f584-486a-8ff4-399a9cf588a2",
    name: "Bruno Souza",
    email: "bruno.souza@company.com",
    role: "Product Designer",
    department: "Design",
    hourly_rate: 40.0,
    avatar_url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150",
    status: "Active",
    created_at: new Date().toISOString(),
  },
];

const DEFAULT_RECORDS: TimeRecord[] = [];

// LocalStorage helpers as reliable offline fallbacks
export function getLocalEmployees(): Employee[] {
  if (typeof window === "undefined") return DEFAULT_EMPLOYEES;
  const data = localStorage.getItem("tracker_employees");
  if (!data) {
    localStorage.setItem("tracker_employees", JSON.stringify(DEFAULT_EMPLOYEES));
    return DEFAULT_EMPLOYEES;
  }
  return JSON.parse(data);
}

export function saveLocalEmployees(employees: Employee[]) {
  if (typeof window !== "undefined") {
    localStorage.setItem("tracker_employees", JSON.stringify(employees));
  }
}

export function getLocalRecords(): TimeRecord[] {
  if (typeof window === "undefined") return DEFAULT_RECORDS;
  const data = localStorage.getItem("tracker_records");
  if (!data) {
    localStorage.setItem("tracker_records", JSON.stringify(DEFAULT_RECORDS));
    return DEFAULT_RECORDS;
  }
  return JSON.parse(data);
}

export function saveLocalRecords(records: TimeRecord[]) {
  if (typeof window !== "undefined") {
    localStorage.setItem("tracker_records", JSON.stringify(records));
  }
}

// Remote Supabase database operations with Portuguese schema mappings
export async function fetchEmployees(): Promise<Employee[]> {
  const local = getLocalEmployees();
  if (!supabase) return local;

  try {
    const { data, error } = await supabase.from("employees").select("*").order("nome", { ascending: true });
    if (error) throw error;
    
    if (data && data.length > 0) {
      const mapped: Employee[] = data.map((row: any) => {
        let extra = { department: "Engineering", hourly_rate: 30, avatar_url: "" };
        if (row.observacoes) {
          try {
            extra = { ...extra, ...JSON.parse(row.observacoes) };
          } catch (e) {
            // Support raw text notes if present
          }
        }
        return {
          id: row.id,
          name: row.nome,
          email: row.cpf || "",
          role: row.cargo || "",
          department: extra.department || "Engineering",
          hourly_rate: extra.hourly_rate || 30.0,
          avatar_url: extra.avatar_url || `https://images.unsplash.com/photo-${getAvatarSeed(row.nome)}?w=150`,
          status: row.situacao === "Inativo" ? "Inactive" : "Active",
          created_at: row.created_at,
        };
      });
      saveLocalEmployees(mapped);
      return mapped;
    }
    
    // Seed Supabase if table is currently empty
    if (data && data.length === 0 && local.length > 0) {
      for (const emp of local) {
        await addEmployee(emp);
      }
    }
    return local;
  } catch (e) {
    console.warn("Supabase fetchEmployees failed, using local storage fallback", e);
    return local;
  }
}

export async function addEmployee(employee: Employee): Promise<Employee> {
  const local = getLocalEmployees();
  // Avoid duplicate ID in local fallback
  if (!local.some(e => e.id === employee.id)) {
    local.push(employee);
  } else {
    const idx = local.findIndex(e => e.id === employee.id);
    local[idx] = employee;
  }
  saveLocalEmployees(local);

  if (supabase) {
    const dbRow = {
      id: employee.id,
      nome: employee.name,
      cpf: employee.email, // using email as CPF for unique identification
      cargo: employee.role,
      situacao: employee.status === "Active" ? "Ativo" : "Inativo",
      data_admissao: new Date().toISOString().split("T")[0],
      carga_horaria_semana: 44,
      jornada_diaria: "08:00",
      intervalo_padrao: "01:00",
      observacoes: JSON.stringify({
        department: employee.department,
        hourly_rate: employee.hourly_rate,
        avatar_url: employee.avatar_url,
      }),
    };
    const { error } = await supabase.from("employees").insert(dbRow);
    if (error) {
      console.error("Supabase addEmployee failed:", error.message);
      throw error;
    }
  }
  return employee;
}

export async function updateEmployee(employee: Employee): Promise<Employee> {
  const local = getLocalEmployees();
  const index = local.findIndex((e) => e.id === employee.id);
  if (index !== -1) {
    local[index] = employee;
    saveLocalEmployees(local);
  }

  if (supabase) {
    const dbRow = {
      nome: employee.name,
      cpf: employee.email,
      cargo: employee.role,
      situacao: employee.status === "Active" ? "Ativo" : "Inativo",
      observacoes: JSON.stringify({
        department: employee.department,
        hourly_rate: employee.hourly_rate,
        avatar_url: employee.avatar_url,
      }),
    };
    const { error } = await supabase.from("employees").update(dbRow).eq("id", employee.id);
    if (error) {
      console.error("Supabase updateEmployee failed:", error.message);
      throw error;
    }
  }
  return employee;
}

export async function deleteEmployee(id: string): Promise<boolean> {
  const local = getLocalEmployees();
  const updated = local.filter((e) => e.id !== id);
  saveLocalEmployees(updated);

  if (supabase) {
    const { error } = await supabase.from("employees").delete().eq("id", id);
    if (error) {
      console.error("Supabase deleteEmployee failed:", error.message);
      throw error;
    }
  }
  return true;
}

export async function fetchRecords(): Promise<TimeRecord[]> {
  const local = getLocalRecords();
  if (!supabase) return local;

  try {
    const { data, error } = await supabase.from("time_records").select("*");
    if (error) throw error;

    if (data) {
      const mapped: TimeRecord[] = data.map((row: any) => {
        const clock_in = combineDateAndTime(row.data, row.entrada);
        const clock_out = combineDateAndTime(row.data, row.saida);

        const breaks: BreakRecord[] = [];
        if (row.saida_almoco) {
          breaks.push({
            start: combineDateAndTime(row.data, row.saida_almoco) || "",
            end: row.retorno_almoco ? combineDateAndTime(row.data, row.retorno_almoco) : undefined,
          });
        }

        const total_hours = row.horas_trabalhadas_minutos ? row.horas_trabalhadas_minutos / 60 : 0;
        const status = row.saida ? "Completed" : "Active";

        return {
          id: row.id,
          employee_id: row.employee_id,
          clock_in: clock_in || row.created_at,
          clock_out,
          notes: row.observacoes || "",
          breaks,
          total_hours,
          status,
        };
      });

      saveLocalRecords(mapped);
      return mapped;
    }
    return local;
  } catch (e) {
    console.warn("Supabase fetchRecords failed, using local storage fallback", e);
    return local;
  }
}

export async function saveRecord(record: TimeRecord): Promise<TimeRecord> {
  const local = getLocalRecords();
  const index = local.findIndex((r) => r.id === record.id);
  if (index !== -1) {
    local[index] = record;
  } else {
    local.unshift(record);
  }
  saveLocalRecords(local);

  if (supabase) {
    const datePart = formatDate(record.clock_in);
    const entrada = formatTime(record.clock_in);
    const saida = formatTime(record.clock_out);

    let saida_almoco: string | null = null;
    let retorno_almoco: string | null = null;
    if (record.breaks && record.breaks.length > 0) {
      const b = record.breaks[0];
      saida_almoco = formatTime(b.start);
      retorno_almoco = formatTime(b.end);
    }

    const worked_minutes = Math.round((record.total_hours || 0) * 60);
    const saldo_minutos = record.status === "Completed" ? (worked_minutes - 480) : 0;

    const dbRow = {
      id: record.id,
      employee_id: record.employee_id,
      data: datePart,
      entrada,
      saida_almoco,
      retorno_almoco,
      saida,
      observacoes: record.notes || null,
      horas_trabalhadas_minutos: worked_minutes,
      saldo_minutos,
      atestado: record.notes?.toLowerCase().includes("atestado") || false,
      declaracao: record.notes?.toLowerCase().includes("declaração") || false,
      falta: record.notes?.toLowerCase().includes("falta") || false,
      folga: record.notes?.toLowerCase().includes("folga") || false,
      feriado: record.notes?.toLowerCase().includes("feriado") || false,
      licenca: record.notes?.toLowerCase().includes("licença") || false,
    };

    let responseError;
    if (index !== -1) {
      const { error } = await supabase.from("time_records").update(dbRow).eq("id", record.id);
      responseError = error;
    } else {
      const { error } = await supabase.from("time_records").insert(dbRow);
      responseError = error;
    }
    if (responseError) {
      console.error("Supabase saveRecord failed:", responseError.message);
      throw responseError;
    }
  }
  return record;
}

export async function deleteRecord(id: string): Promise<boolean> {
  const local = getLocalRecords();
  const updated = local.filter((r) => r.id !== id);
  saveLocalRecords(updated);

  if (supabase) {
    const { error } = await supabase.from("time_records").delete().eq("id", id);
    if (error) {
      console.error("Supabase deleteRecord failed:", error.message);
      throw error;
    }
  }
  return true;
}
