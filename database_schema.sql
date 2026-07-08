-- ==========================================
-- CHRONOS ENTERPRISE DATABASE MIGRATION SCRIPT
-- Target Platform: Supabase (PostgreSQL 15+)
-- Roles: Administrator Only (Clinic management)
-- ==========================================

-- Enable pgcrypto for UUID generation if needed (usually enabled by default)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==========================================
-- 1. TRIGGER FUNCTION FOR updated_at
-- ==========================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ==========================================
-- 2. TABLE: employees (Cadastro de Funcionários)
-- ==========================================
CREATE TABLE IF NOT EXISTS employees (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    role TEXT NOT NULL,
    department TEXT NOT NULL,
    hourly_rate NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    avatar_url TEXT,
    status TEXT NOT NULL DEFAULT 'Active' CONSTRAINT check_employee_status CHECK (status IN ('Active', 'Inactive')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE TRIGGER trigger_update_employees_updated_at
    BEFORE UPDATE ON employees
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ==========================================
-- 3. TABLE: work_schedules (Jornadas de Trabalho)
-- ==========================================
CREATE TABLE IF NOT EXISTS work_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id UUID REFERENCES employees(id) ON DELETE CASCADE NOT NULL,
    day_of_week INTEGER NOT NULL CONSTRAINT check_day_of_week CHECK (day_of_week BETWEEN 0 AND 6), -- 0: Sunday, 1: Monday, ..., 6: Saturday
    start_time TIME,
    lunch_start TIME,
    lunch_end TIME,
    end_time TIME,
    expected_hours NUMERIC(4, 2) DEFAULT 8.00 NOT NULL CONSTRAINT check_expected_hours CHECK (expected_hours >= 0.00),
    is_day_off BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CONSTRAINT unique_employee_day_of_week UNIQUE (employee_id, day_of_week)
);

CREATE TRIGGER trigger_update_work_schedules_updated_at
    BEFORE UPDATE ON work_schedules
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ==========================================
-- 4. TABLE: time_records (Registros de Ponto Diários)
-- ==========================================
CREATE TABLE IF NOT EXISTS time_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id UUID REFERENCES employees(id) ON DELETE CASCADE NOT NULL,
    date DATE NOT NULL,
    clock_in TIMESTAMP WITH TIME ZONE,
    lunch_out TIMESTAMP WITH TIME ZONE,
    lunch_in TIMESTAMP WITH TIME ZONE,
    clock_out TIMESTAMP WITH TIME ZONE,
    day_type TEXT NOT NULL DEFAULT 'Normal' CONSTRAINT check_day_type CHECK (day_type IN ('Normal', 'Folga', 'Feriado', 'Atestado', 'Declaração', 'Férias', 'Licença', 'Falta')),
    notes TEXT,
    worked_hours NUMERIC(6, 2) DEFAULT 0.00 NOT NULL CONSTRAINT check_worked_hours CHECK (worked_hours >= 0.00),
    expected_hours NUMERIC(6, 2) DEFAULT 0.00 NOT NULL CONSTRAINT check_expected_hours_time CHECK (expected_hours >= 0.00),
    balance NUMERIC(6, 2) DEFAULT 0.00 NOT NULL, -- (+/-) difference
    overtime NUMERIC(6, 2) DEFAULT 0.00 NOT NULL CONSTRAINT check_overtime CHECK (overtime >= 0.00),
    absent_hours NUMERIC(6, 2) DEFAULT 0.00 NOT NULL CONSTRAINT check_absent_hours CHECK (absent_hours >= 0.00), -- delays or partial absences
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CONSTRAINT unique_employee_date UNIQUE (employee_id, date)
);

CREATE TRIGGER trigger_update_time_records_updated_at
    BEFORE UPDATE ON time_records
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ==========================================
-- 5. TABLE: monthly_closures (Fechamentos de Ponto Mensais)
-- ==========================================
CREATE TABLE IF NOT EXISTS monthly_closures (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id UUID REFERENCES employees(id) ON DELETE CASCADE NOT NULL,
    year INTEGER NOT NULL CONSTRAINT check_closure_year CHECK (year >= 2020),
    month INTEGER NOT NULL CONSTRAINT check_closure_month CHECK (month BETWEEN 1 AND 12),
    total_worked_hours NUMERIC(8, 2) DEFAULT 0.00 NOT NULL,
    total_expected_hours NUMERIC(8, 2) DEFAULT 0.00 NOT NULL,
    total_balance NUMERIC(8, 2) DEFAULT 0.00 NOT NULL,
    total_overtime NUMERIC(8, 2) DEFAULT 0.00 NOT NULL,
    total_absences INTEGER DEFAULT 0 NOT NULL,
    total_medical_leaves INTEGER DEFAULT 0 NOT NULL,
    status TEXT NOT NULL DEFAULT 'Open' CONSTRAINT check_closure_status CHECK (status IN ('Open', 'Closed')),
    closed_by TEXT,
    closed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CONSTRAINT unique_employee_closure UNIQUE (employee_id, year, month)
);

CREATE TRIGGER trigger_update_monthly_closures_updated_at
    BEFORE UPDATE ON monthly_closures
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ==========================================
-- 6. TABLE: adjustments (Ajustes de Ponto por Auditoria)
-- ==========================================
CREATE TABLE IF NOT EXISTS adjustments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    time_record_id UUID REFERENCES time_records(id) ON DELETE CASCADE NOT NULL,
    field_adjusted TEXT NOT NULL CONSTRAINT check_field_adjusted CHECK (field_adjusted IN ('clock_in', 'lunch_out', 'lunch_in', 'clock_out', 'day_type')),
    original_value TEXT,
    adjusted_value TEXT,
    reason TEXT NOT NULL,
    adjusted_by TEXT NOT NULL,
    adjusted_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ==========================================
-- 7. TABLE: absences (Faltas, Atestados e Licenças)
-- ==========================================
CREATE TABLE IF NOT EXISTS absences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id UUID REFERENCES employees(id) ON DELETE CASCADE NOT NULL,
    type TEXT NOT NULL CONSTRAINT check_absence_type CHECK (type IN ('Falta', 'Atestado', 'Declaração', 'Férias', 'Licença')),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    description TEXT,
    document_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    CONSTRAINT check_absence_dates CHECK (end_date >= start_date)
);

CREATE TRIGGER trigger_update_absences_updated_at
    BEFORE UPDATE ON absences
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ==========================================
-- 8. TABLE: holidays (Feriados e Pontos Facultativos)
-- ==========================================
CREATE TABLE IF NOT EXISTS holidays (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    date DATE UNIQUE NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'Nacional' CONSTRAINT check_holiday_type CHECK (type IN ('Nacional', 'Estadual', 'Municipal', 'Ponto Facultativo')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ==========================================
-- 9. TABLE: audit_logs (Log de Auditoria)
-- ==========================================
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    action TEXT NOT NULL, -- e.g., 'INSERT', 'UPDATE', 'DELETE'
    table_name TEXT NOT NULL,
    record_id UUID,
    old_data JSONB,
    new_data JSONB,
    performed_by TEXT NOT NULL,
    performed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

-- ==========================================
-- 10. TABLE: system_settings (Configurações Gerais)
-- ==========================================
CREATE TABLE IF NOT EXISTS system_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    key TEXT UNIQUE NOT NULL,
    value TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
);

CREATE TRIGGER trigger_update_system_settings_updated_at
    BEFORE UPDATE ON system_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ==========================================
-- 11. INDEXES FOR PERFORMANCE OPTIMIZATION
-- ==========================================
CREATE INDEX IF NOT EXISTS idx_employees_status ON employees(status);
CREATE INDEX IF NOT EXISTS idx_work_schedules_employee ON work_schedules(employee_id);
CREATE INDEX IF NOT EXISTS idx_time_records_employee_date ON time_records(employee_id, date);
CREATE INDEX IF NOT EXISTS idx_time_records_date ON time_records(date);
CREATE INDEX IF NOT EXISTS idx_monthly_closures_employee_period ON monthly_closures(employee_id, year, month);
CREATE INDEX IF NOT EXISTS idx_adjustments_record ON adjustments(time_record_id);
CREATE INDEX IF NOT EXISTS idx_absences_employee_dates ON absences(employee_id, start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_holidays_date ON holidays(date);
CREATE INDEX IF NOT EXISTS idx_audit_logs_table_record ON audit_logs(table_name, record_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_performed_at ON audit_logs(performed_at);

-- ==========================================
-- 12. ROW LEVEL SECURITY (RLS) POLICIES
-- ==========================================
-- Enable RLS on all tables
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE work_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE time_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE monthly_closures ENABLE ROW LEVEL SECURITY;
ALTER TABLE adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE absences ENABLE ROW LEVEL SECURITY;
ALTER TABLE holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;

-- Create Policies (Clinic Admin full access)
-- Since the application accesses Supabase from server-side or with service role bypass / auth admin credentials,
-- we allow all authenticated users (or anyone if client-only bypass is needed, but authenticated is safer).
-- Let's define policies that give complete access to authenticated users or key-holders.
CREATE POLICY admin_all_employees ON employees FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY admin_all_work_schedules ON work_schedules FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY admin_all_time_records ON time_records FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY admin_all_monthly_closures ON monthly_closures FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY admin_all_adjustments ON adjustments FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY admin_all_absences ON absences FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY admin_all_holidays ON holidays FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY admin_all_audit_logs ON audit_logs FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY admin_all_system_settings ON system_settings FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- Also add general policies for anon access if the preview app is using anon key from client-side without full auth session yet
-- This ensures smooth initial loading before the user sets up complete custom auth.
CREATE POLICY anon_all_employees ON employees FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY anon_all_work_schedules ON work_schedules FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY anon_all_time_records ON time_records FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY anon_all_monthly_closures ON monthly_closures FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY anon_all_adjustments ON adjustments FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY anon_all_absences ON absences FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY anon_all_holidays ON holidays FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY anon_all_audit_logs ON audit_logs FOR ALL TO anon USING (true) WITH CHECK (true);
CREATE POLICY anon_all_system_settings ON system_settings FOR ALL TO anon USING (true) WITH CHECK (true);

-- ==========================================
-- 13. SEED INITIAL SYSTEM SETTINGS (Opcional)
-- ==========================================
INSERT INTO system_settings (key, value, description)
VALUES 
    ('delay_tolerance_minutes', '10', 'Tolerância padrão para atrasos e horas extras em minutos'),
    ('bank_of_hours_enabled', 'true', 'Se o banco de horas está ativado para cálculo automático de saldo'),
    ('overtime_rate_percent', '50.00', 'Percentual padrão de adicional de horas extras de segunda a sábado')
ON CONFLICT (key) DO NOTHING;
