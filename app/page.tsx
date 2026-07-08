"use client";

import React, { useState, useEffect } from "react";
import { 
  LayoutDashboard, 
  Clock, 
  Users, 
  FileText, 
  History, 
  Database,
  Menu,
  X,
  User,
  Coffee,
  HelpCircle,
  CheckCircle2,
  AlertCircle,
  Copy,
  RotateCw,
  Terminal,
  ExternalLink,
  Check
} from "lucide-react";
import { 
  Employee, 
  TimeRecord, 
  fetchEmployees, 
  addEmployee, 
  updateEmployee, 
  deleteEmployee, 
  fetchRecords, 
  saveRecord, 
  deleteRecord,
  supabase
} from "../lib/supabase";
import Dashboard from "../components/Dashboard";
import TimeRecordForm from "../components/TimeRecordForm";
import Employees from "../components/Employees";
import Reports from "../components/Reports";
import HistoryLog from "../components/HistoryLog";
import { motion, AnimatePresence } from "motion/react";

export default function Home() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [records, setRecords] = useState<TimeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<"Connected" | "Local-Only">("Local-Only");
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Database initialization/verification states
  const [dbVerified, setDbVerified] = useState(false);
  const [dbChecking, setDbChecking] = useState(true);
  const [dbTables, setDbTables] = useState<Record<string, boolean>>({});
  const [sqlSchema, setSqlSchema] = useState("");
  const [copySuccess, setCopySuccess] = useState(false);
  const [dbError, setDbError] = useState("");

  const checkDatabase = async (silent = false) => {
    if (!silent) setDbChecking(true);
    setDbError("");
    try {
      const res = await fetch("/api/database/check");
      const data = await res.json();
      if (data.success) {
        setDbTables(data.tables || {});
        if (data.allCreated) {
          setDbVerified(true);
          setSyncStatus("Connected");
          // If database is fully created, fetch the actual data
          await loadAppData();
        } else {
          setDbVerified(false);
          // Fetch the SQL schema to show on screen
          await fetchSchema();
        }
      } else {
        setDbError(data.error || "Erro de conexão ao banco de dados.");
        setDbVerified(false);
      }
    } catch (err: any) {
      console.error("Erro ao verificar banco de dados:", err);
      setDbError("Não foi possível conectar ao servidor de verificação.");
      setDbVerified(false);
    } finally {
      setDbChecking(false);
      setLoading(false);
    }
  };

  const fetchSchema = async () => {
    try {
      const res = await fetch("/api/database/schema");
      const data = await res.json();
      if (data.success) {
        setSqlSchema(data.schema);
      }
    } catch (err) {
      console.error("Erro ao carregar schema SQL:", err);
    }
  };

  const loadAppData = async () => {
    try {
      const empList = await fetchEmployees();
      const recList = await fetchRecords();
      setEmployees(empList);
      setRecords(recList);
    } catch (err) {
      console.error("Erro ao carregar dados dos funcionários e registros:", err);
    }
  };

  // Run database check on mount
  useEffect(() => {
    checkDatabase();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCopySchema = () => {
    navigator.clipboard.writeText(sqlSchema);
    setCopySuccess(true);
    setTimeout(() => setCopySuccess(false), 2000);
  };

  // Employee Operations
  const handleAddEmployee = async (newEmp: Employee) => {
    const added = await addEmployee(newEmp);
    setEmployees((prev) => [...prev, added]);
    return added;
  };

  const handleUpdateEmployee = async (updatedEmp: Employee) => {
    const updated = await updateEmployee(updatedEmp);
    setEmployees((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
    return updated;
  };

  const handleDeleteEmployee = async (id: string) => {
    const success = await deleteEmployee(id);
    if (success) {
      setEmployees((prev) => prev.filter((e) => e.id !== id));
    }
    return success;
  };

  // Time Record Operations
  const handleSaveRecord = async (record: TimeRecord) => {
    const saved = await saveRecord(record);
    setRecords((prev) => {
      const exists = prev.some((r) => r.id === saved.id);
      if (exists) {
        return prev.map((r) => (r.id === saved.id ? saved : r));
      } else {
        return [saved, ...prev];
      }
    });
    return saved;
  };

  const handleDeleteRecord = async (id: string) => {
    const success = await deleteRecord(id);
    if (success) {
      setRecords((prev) => prev.filter((r) => r.id !== id));
    }
    return success;
  };

  const navItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "punch", label: "Punch Station", icon: Clock },
    { id: "employees", label: "Employees", icon: Users },
    { id: "reports", label: "Reports & Payroll", icon: FileText },
    { id: "history", label: "Shift History", icon: History },
  ];

  if (dbChecking) {
    return (
      <div className="w-full h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-100 font-sans" id="database-loading-screen">
        <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4" />
        <h1 className="font-bold text-xl tracking-tight mb-1">Verificando Banco de Dados...</h1>
        <p className="text-slate-400 text-sm">Validando infraestrutura e tabelas no Supabase.</p>
      </div>
    );
  }

  if (!dbVerified) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 font-sans flex flex-col justify-between" id="database-setup-wizard">
        <div className="max-w-6xl mx-auto px-6 py-10 w-full flex-1 flex flex-col">
          {/* Header */}
          <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="text-indigo-400 text-xs font-bold tracking-widest uppercase">PONTOS ADM — SETUP DE SEGURANÇA</span>
              <h1 className="text-3xl font-extrabold text-white mt-1 tracking-tight">Banco de Dados Requerido</h1>
              <p className="text-slate-400 text-sm mt-1">Conecte sua conta do Supabase e instale o esquema de tabelas profissional para iniciar.</p>
            </div>
            <button
              onClick={() => checkDatabase(false)}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
              Verificar Conexão
            </button>
          </div>

          {/* Bento Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-8 flex-1">
            {/* Status das Tabelas - Column Span 5 */}
            <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col">
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <Database className="w-5 h-5 text-indigo-400" />
                Status do Banco de Dados
              </h2>
              
              <div className="space-y-3 flex-1 overflow-y-auto max-h-[350px] pr-2">
                {Object.entries({
                  employees: "Funcionários (employees)",
                  time_records: "Registros de Ponto (time_records)",
                  admin_users: "Usuários Administradores (admin_users)",
                  monthly_closings: "Fechamentos Mensais (monthly_closings)",
                  change_history: "Histórico de Alterações (change_history)"
                }).map(([key, label]) => {
                  const exists = dbTables[key];
                  return (
                    <div key={key} className="flex items-center justify-between p-3 bg-slate-950/50 rounded-xl border border-slate-800/50 transition-all hover:bg-slate-950">
                      <span className="text-xs font-semibold text-slate-300">{label}</span>
                      {exists ? (
                        <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-bold rounded-full px-2.5 py-1 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Ativa
                        </span>
                      ) : (
                        <span className="bg-rose-500/10 text-rose-400 border border-rose-500/20 text-[10px] font-bold rounded-full px-2.5 py-1 flex items-center gap-1 animate-pulse">
                          <AlertCircle className="w-3.5 h-3.5" /> Pendente
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {dbError && (
                <div className="mt-4 p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-xl font-semibold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0" />
                  <span>{dbError}</span>
                </div>
              )}
            </div>

            {/* Passo a Passo - Column Span 7 */}
            <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col">
              <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                <Terminal className="w-5 h-5 text-indigo-400" />
                Como instalar as tabelas no Supabase:
              </h2>

              <div className="space-y-4 flex-1">
                {[
                  {
                    step: "1",
                    title: "Copiar o Código SQL",
                    desc: "Use o botão de cópia na caixa do Script de Migração logo abaixo para copiar o script DDL completo para sua área de transferência."
                  },
                  {
                    step: "2",
                    title: "Acessar o SQL Editor no Supabase",
                    desc: "Acesse o painel do seu projeto no Supabase Dashboard, clique em 'SQL Editor' no menu lateral esquerdo e depois em '+ New Query'."
                  },
                  {
                    step: "3",
                    title: "Executar o Script",
                    desc: "Cole todo o código copiado no editor e clique no botão 'Run' (Executar) no canto inferior direito."
                  },
                  {
                    step: "4",
                    title: "Confirmar a Migração",
                    desc: "Clique no botão 'Verificar Conexão' acima ou no final da página para confirmar que as 9 tabelas foram criadas com sucesso."
                  }
                ].map((item) => (
                  <div key={item.step} className="flex gap-4">
                    <div className="w-7 h-7 rounded-lg bg-indigo-600/20 border border-indigo-500/30 text-indigo-400 font-bold text-xs flex items-center justify-center flex-shrink-0">
                      {item.step}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">{item.title}</h3>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Script SQL Box */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col flex-1 min-h-[350px]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Terminal className="w-5 h-5 text-indigo-400" />
                <span className="text-sm font-bold text-white">Script de Migração SQL Completo</span>
              </div>
              <button
                onClick={handleCopySchema}
                disabled={!sqlSchema}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                  copySuccess 
                    ? "bg-emerald-600 text-white" 
                    : "bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white"
                }`}
              >
                {copySuccess ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copiar Código SQL
                  </>
                )}
              </button>
            </div>

            <div className="relative flex-1 bg-slate-950 border border-slate-800/80 rounded-xl overflow-hidden min-h-[250px]">
              <textarea
                readOnly
                value={sqlSchema || "Carregando esquema SQL de migração..."}
                className="w-full h-full p-4 font-mono text-[10px] md:text-xs text-slate-300 bg-transparent resize-none focus:outline-none focus:ring-0 select-all pr-12 overflow-y-auto absolute inset-0"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer className="py-6 border-t border-slate-900 bg-slate-950 flex justify-center text-xs text-slate-500 font-semibold gap-2">
          <span>PONTOS ADM Enterprise Core</span>
          <span>•</span>
          <span>© 2026 Chronos. Todos os direitos reservados.</span>
        </footer>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-800 font-sans" id="applet-viewport">
      {/* Sidebar for Desktop */}
      <aside className="hidden lg:flex flex-col w-64 bg-slate-900 text-slate-100 border-r border-slate-800" id="desktop-sidebar">
        {/* Brand Header */}
        <div className="p-6 border-b border-slate-800 flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center font-bold text-white shadow-md shadow-indigo-600/10">
            HR
          </div>
          <div>
            <h1 className="font-extrabold tracking-tight text-white leading-tight">CHRONOS</h1>
            <p className="text-[10px] text-slate-400 font-semibold tracking-widest uppercase">Time Tracking</p>
          </div>
        </div>

        {/* Database Sync Status Badge */}
        <div className="px-6 py-4 border-b border-slate-800/60 bg-slate-950/20">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-400">Database Engine</span>
            {syncStatus === "Connected" ? (
              <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full px-2.5 py-0.5 text-[10px] font-bold flex items-center gap-1">
                <Database className="w-3 h-3" />
                SUPABASE
              </span>
            ) : (
              <span className="bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-full px-2.5 py-0.5 text-[10px] font-bold flex items-center gap-1" title="Offline-ready local data fallback sync active">
                <Database className="w-3 h-3" />
                LOCAL REPO
              </span>
            )}
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const IconComponent = item.icon;
            const isSelected = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold tracking-wide transition-all cursor-pointer ${
                  isSelected 
                    ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/10" 
                    : "text-slate-400 hover:text-white hover:bg-slate-800/50"
                }`}
                id={`nav-${item.id}`}
              >
                <IconComponent className="w-5 h-5 flex-shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Footer info panel */}
        <div className="p-6 border-t border-slate-800/80 bg-slate-950/20 text-[10px] font-semibold text-slate-500 space-y-1">
          <p>Chronos Enterprise Core v1.4.2</p>
          <p>© 2026 Chronos. All rights reserved.</p>
        </div>
      </aside>

      {/* Main Viewport */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden" id="main-content-panel">
        {/* Header Bar */}
        <header className="bg-white border-b border-slate-100 h-16 flex items-center justify-between px-6 flex-shrink-0" id="main-header">
          <div className="flex items-center gap-4">
            {/* Mobile Sidebar Trigger */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-50 rounded-xl transition-all cursor-pointer"
            >
              <Menu className="w-6 h-6" />
            </button>

            {/* Path Breadcrumb */}
            <div className="text-sm font-bold text-slate-400 flex items-center gap-2">
              <span>Enterprise Hub</span>
              <span>/</span>
              <span className="text-slate-800 capitalize">
                {navItems.find((n) => n.id === activeTab)?.label}
              </span>
            </div>
          </div>

          {/* Quick Stats Panel Header */}
          <div className="flex items-center gap-4 text-xs font-semibold">
            {syncStatus !== "Connected" && (
              <div className="hidden sm:flex items-center gap-1 bg-amber-50 text-amber-800 border border-amber-100 px-3 py-1.5 rounded-full" title="No Supabase tables found. Utilizing auto-seeded Local Storage fallbacks.">
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Running in Secure Sandbox Fallback Mode</span>
              </div>
            )}
            
            <div className="flex items-center gap-2 text-slate-500 bg-slate-50 border border-slate-100 px-3.5 py-1.5 rounded-full">
              <User className="w-3.5 h-3.5 text-indigo-500" />
              <span>Admin Console</span>
            </div>
          </div>
        </header>

        {/* Mobile Sidebar overlay lookalike */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <>
              {/* Backdrop */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.4 }}
                exit={{ opacity: 0 }}
                onClick={() => setIsMobileMenuOpen(false)}
                className="fixed inset-0 bg-black z-40 lg:hidden"
              />
              {/* Drawer */}
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", damping: 25, stiffness: 200 }}
                className="fixed inset-y-0 left-0 w-64 bg-slate-900 text-slate-100 z-50 lg:hidden flex flex-col"
              >
                <div className="p-6 border-b border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center font-bold text-white text-sm">
                      HR
                    </div>
                    <span className="font-extrabold tracking-tight text-white">CHRONOS</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-all"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="px-6 py-4 border-b border-slate-800/60 bg-slate-950/20 text-xs font-semibold flex items-center justify-between">
                  <span className="text-slate-400">Database Engine</span>
                  {syncStatus === "Connected" ? (
                    <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full px-2 py-0.5 text-[9px] font-bold">
                      SUPABASE
                    </span>
                  ) : (
                    <span className="bg-amber-500/10 text-amber-400 border border-amber-500/20 rounded-full px-2 py-0.5 text-[9px] font-bold">
                      LOCAL REPO
                    </span>
                  )}
                </div>

                <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
                  {navItems.map((item) => {
                    const IconComponent = item.icon;
                    const isSelected = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.id);
                          setIsMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold tracking-wide transition-all cursor-pointer ${
                          isSelected 
                            ? "bg-indigo-600 text-white" 
                            : "text-slate-400 hover:text-white hover:bg-slate-800/50"
                        }`}
                      >
                        <IconComponent className="w-5 h-5 flex-shrink-0" />
                        {item.label}
                      </button>
                    );
                  })}
                </nav>
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Component Display stage */}
        <main className="flex-1 overflow-y-auto p-6 md:p-8" id="stage-panel">
          {loading ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
              <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4" />
              <p className="font-semibold text-sm">Authenticating and loading secure data files...</p>
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.15 }}
                className="h-full"
              >
                {activeTab === "dashboard" && (
                  <Dashboard 
                    employees={employees} 
                    records={records} 
                    onTabChange={setActiveTab} 
                  />
                )}
                {activeTab === "punch" && (
                  <TimeRecordForm 
                    employees={employees} 
                    records={records} 
                    onSaveRecord={handleSaveRecord} 
                  />
                )}
                {activeTab === "employees" && (
                  <Employees 
                    employees={employees} 
                    onAddEmployee={handleAddEmployee} 
                    onUpdateEmployee={handleUpdateEmployee} 
                    onDeleteEmployee={handleDeleteEmployee} 
                  />
                )}
                {activeTab === "reports" && (
                  <Reports 
                    employees={employees} 
                    records={records} 
                  />
                )}
                {activeTab === "history" && (
                  <HistoryLog 
                    employees={employees} 
                    records={records} 
                    onSaveRecord={handleSaveRecord} 
                    onDeleteRecord={handleDeleteRecord} 
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>
      </div>
    </div>
  );
}
