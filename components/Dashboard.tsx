"use client";

import React, { useState, useEffect } from "react";
import { 
  Users, 
  Clock, 
  DollarSign, 
  TrendingUp, 
  Coffee, 
  ChevronRight,
  Activity,
  Calendar,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle,
  FileText
} from "lucide-react";
import { Employee, TimeRecord } from "../lib/supabase";
import { 
  calculateRecordDetails, 
  formatMinutesWithSign, 
  formatMinutesStandard 
} from "../lib/calculations";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell
} from "recharts";

interface DashboardProps {
  employees: Employee[];
  records: TimeRecord[];
  onTabChange: (tab: string) => void;
}

export default function Dashboard({
  employees,
  records,
  onTabChange
}: DashboardProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // 1. Calculate general statistics
  const activeEmployees = employees.filter((e) => e.status === "Active");
  const totalEmployeesCount = employees.length;

  // Active shifts right now
  const activeShifts = records.filter((r) => r.status === "Active");
  const clockedInCount = activeShifts.length;

  // Today's total work hours completed
  const getTodayStart = () => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  };
  const todayStart = getTodayStart();

  const completedToday = records.filter(
    (r) => r.status === "Completed" && r.clock_out && new Date(r.clock_out) >= todayStart
  );
  
  const todayHoursLogged = completedToday.reduce((acc, r) => acc + (r.total_hours || 0), 0);

  // Weekly estimated payroll costs
  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

  const completedThisWeek = records.filter(
    (r) => r.status === "Completed" && r.clock_out && new Date(r.clock_out) >= oneWeekAgo
  );

  const estimatedWeeklyPayroll = completedThisWeek.reduce((acc, r) => {
    const emp = employees.find((e) => e.id === r.employee_id);
    const rate = emp ? emp.hourly_rate : 30;
    return acc + ((r.total_hours || 0) * rate);
  }, 0);

  // Advanced calculations for Bento Grid
  let totalPeriodBalanceMinutes = 0;
  let totalDelaysCount = 0;
  let totalAbsencesCount = 0;

  records.forEach((r) => {
    const details = calculateRecordDetails(r);
    if (r.status === "Completed") {
      totalPeriodBalanceMinutes += details.balanceMinutes;
    }
    if (details.delayMinutes > 0) {
      totalDelaysCount++;
    }
    if (r.notes?.toLowerCase().includes("falta")) {
      totalAbsencesCount++;
    }
  });

  // 2. Prepare Chart Data (Average Workday Duration for last 7 days)
  const getDailyChartData = () => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toLocaleDateString("en-US", { weekday: "short", day: "numeric" });
      
      // Filter records completed on this specific day
      const dayStart = new Date(d);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(d);
      dayEnd.setHours(23, 59, 59, 999);

      const dayRecords = records.filter((r) => {
        if (r.status !== "Completed" || !r.clock_out) return false;
        const outDate = new Date(r.clock_out);
        return outDate >= dayStart && outDate <= dayEnd;
      });

      const totalMins = dayRecords.reduce((acc, r) => {
        const details = calculateRecordDetails(r);
        return acc + details.workedMinutes;
      }, 0);

      const avgHours = dayRecords.length > 0 ? (totalMins / dayRecords.length / 60) : 0;
      days.push({
        name: dateStr,
        "Jornada Média (h)": parseFloat(avgHours.toFixed(1)),
        "Total de Horas": parseFloat((totalMins / 60).toFixed(1)),
      });
    }
    return days;
  };

  // 3. Prepare Department breakdown (Pie Chart data)
  const getDepartmentBreakdown = () => {
    const breakdown: Record<string, number> = {};
    
    completedThisWeek.forEach((r) => {
      const emp = employees.find((e) => e.id === r.employee_id);
      const dept = emp ? emp.department : "Other";
      breakdown[dept] = (breakdown[dept] || 0) + (r.total_hours || 0);
    });

    const colors = ["#4f46e5", "#3b82f6", "#10b981", "#f59e0b", "#ec4899", "#8b5cf6", "#14b8a6"];
    return Object.keys(breakdown).map((dept, index) => ({
      name: dept,
      value: parseFloat(breakdown[dept].toFixed(1)),
      color: colors[index % colors.length],
    }));
  };

  const chartData = getDailyChartData();
  const departmentData = getDepartmentBreakdown();

  // Get the last 4 records for the recent logs feed
  const recentRecords = [...records]
    .sort((a, b) => new Date(b.clock_in).getTime() - new Date(a.clock_in).getTime())
    .slice(0, 4);

  return (
    <div className="space-y-8" id="dashboard-container">
      {/* Bento Grid layout */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6" id="bento-grid-dashboard">
        
        {/* Bento Card 1: Colaboradores Ativos */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col justify-between hover:shadow-md transition-all relative overflow-hidden group" id="bento-card-active-now">
          <div className="absolute top-0 right-0 w-20 h-20 bg-emerald-50/50 rounded-bl-full -mr-4 -mt-4 transition-all group-hover:scale-110" />
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Ativos em Tempo Real</span>
            </div>
            
            <div className="space-y-1">
              <div className="text-4xl font-mono font-bold text-slate-800 flex items-baseline gap-1.5">
                {clockedInCount}
                <span className="text-sm font-sans font-medium text-slate-400">em atividade</span>
              </div>
              <p className="text-xs text-slate-500">Colaboradores com registro de ponto aberto agora</p>
            </div>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-50 flex items-center justify-between text-xs font-semibold text-indigo-600 hover:text-indigo-500 cursor-pointer" onClick={() => onTabChange("punch")}>
            <span>Ir para Punch Station</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </div>

        {/* Bento Card 2: Saldo Geral do Período */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col justify-between hover:shadow-md transition-all relative overflow-hidden group" id="bento-card-period-balance">
          <div className={`absolute top-0 right-0 w-20 h-20 rounded-bl-full -mr-4 -mt-4 transition-all group-hover:scale-110 ${
            totalPeriodBalanceMinutes >= 0 ? "bg-emerald-50/50" : "bg-rose-50/50"
          }`} />
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              {totalPeriodBalanceMinutes >= 0 ? (
                <ArrowUpRight className="w-4 h-4 text-emerald-500" />
              ) : (
                <ArrowDownRight className="w-4 h-4 text-rose-500" />
              )}
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Banco de Horas Geral</span>
            </div>

            <div className="space-y-1">
              <div className={`text-3xl font-mono font-bold tracking-tight ${
                totalPeriodBalanceMinutes >= 0 ? "text-emerald-600" : "text-rose-600"
              }`}>
                {formatMinutesWithSign(totalPeriodBalanceMinutes)}
              </div>
              <p className="text-xs text-slate-500">Saldo acumulado consolidado da equipe no período</p>
            </div>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-50 flex items-center justify-between text-[11px] text-slate-400">
            <span>Período Corrente</span>
            <span className="font-semibold text-slate-500">Ativo</span>
          </div>
        </div>

        {/* Bento Card 3: Ocorrências de Jornada */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col justify-between hover:shadow-md transition-all relative overflow-hidden group" id="bento-card-occurrences">
          <div className="absolute top-0 right-0 w-20 h-20 bg-rose-50/50 rounded-bl-full -mr-4 -mt-4 transition-all group-hover:scale-110" />
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Monitor de Ocorrências</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="text-2xl font-mono font-bold text-rose-500">{totalDelaysCount}</div>
                <div className="text-[10px] text-slate-400 font-bold uppercase">Atrasos</div>
              </div>
              <div>
                <div className="text-2xl font-mono font-bold text-amber-500">{totalAbsencesCount}</div>
                <div className="text-[10px] text-slate-400 font-bold uppercase">Faltas</div>
              </div>
            </div>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-50 text-[10px] text-slate-500 flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <span>Controle automático de atrasos (após 08h)</span>
          </div>
        </div>

        {/* Bento Card 4: Tamanho da Equipe */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col justify-between hover:shadow-md transition-all relative overflow-hidden group" id="bento-card-team-stats">
          <div className="absolute top-0 right-0 w-20 h-20 bg-indigo-50/35 rounded-bl-full -mr-4 -mt-4 transition-all group-hover:scale-110" />
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-500" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Colaboradores</span>
            </div>

            <div className="space-y-1">
              <div className="text-4xl font-mono font-bold text-slate-800">
                {activeEmployees.length}
                <span className="text-lg font-sans font-medium text-slate-400 ml-1">/ {totalEmployeesCount}</span>
              </div>
              <p className="text-xs text-slate-500">Colaboradores ativos na plataforma</p>
            </div>
          </div>
          <div className="mt-6 pt-4 border-t border-slate-50 flex items-center justify-between text-xs font-semibold text-indigo-600 hover:text-indigo-500 cursor-pointer" onClick={() => onTabChange("employees")}>
            <span>Lista de Membros</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        </div>

        {/* Bento Card 5: Gráfico de Jornada Média & Volume (Spans 3 columns on large screens) */}
        {mounted && (
          <div className="lg:col-span-3 bg-white rounded-2xl p-6 shadow-sm border border-slate-100" id="bento-card-average-workday-chart">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h3 className="text-base font-bold text-slate-800">Gráfico de Jornada Média Semanal</h3>
                <p className="text-xs text-slate-400 font-medium">Histórico diário da duração média de shift trabalhada por colaborador</p>
              </div>
              <div className="w-9 h-9 bg-indigo-50 rounded-lg flex items-center justify-center text-indigo-600">
                <Calendar className="w-5 h-5" />
              </div>
            </div>

            <div className="h-80 w-full" id="bar-chart-recharts">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <XAxis 
                    dataKey="name" 
                    stroke="#94a3b8" 
                    fontSize={11} 
                    fontFamily="var(--font-sans)" 
                    tickLine={false} 
                  />
                  <YAxis 
                    stroke="#94a3b8" 
                    fontSize={11} 
                    fontFamily="var(--font-sans)" 
                    tickLine={false} 
                    axisLine={false}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: "#1e293b", 
                      border: "none", 
                      borderRadius: "12px", 
                      color: "#fff", 
                      fontFamily: "var(--font-sans)",
                      fontSize: "12px"
                    }} 
                    cursor={{ fill: "rgba(79, 70, 229, 0.04)" }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', fontFamily: 'var(--font-sans)' }} />
                  <Bar 
                    dataKey="Jornada Média (h)" 
                    fill="#4f46e5" 
                    radius={[6, 6, 0, 0]} 
                    maxBarSize={32} 
                  />
                  <Bar 
                    dataKey="Total de Horas" 
                    fill="#3b82f6" 
                    radius={[6, 6, 0, 0]} 
                    maxBarSize={32} 
                    opacity={0.7}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Bento Card 6: Alocação por Setor */}
        {mounted && (
          <div className="lg:col-span-1 bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col justify-between" id="bento-card-departments">
            <div>
              <h3 className="text-base font-bold text-slate-800">Divisão de Setores</h3>
              <p className="text-xs text-slate-400 font-medium">Distribuição percentual das horas nesta semana</p>
            </div>

            {departmentData.length > 0 ? (
              <>
                <div className="h-44 w-full relative flex items-center justify-center my-2" id="pie-chart-recharts">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={departmentData}
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={70}
                        paddingAngle={4}
                        dataKey="value"
                      >
                        {departmentData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: "#1e293b", 
                          border: "none", 
                          borderRadius: "12px", 
                          color: "#fff", 
                          fontFamily: "var(--font-sans)",
                          fontSize: "12px"
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  
                  {/* Absolute Center Text */}
                  <div className="absolute flex flex-col items-center">
                    <span className="text-[10px] text-slate-400 font-bold tracking-wider uppercase">Setores</span>
                    <span className="text-lg font-bold font-mono text-slate-800">
                      {departmentData.length}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 overflow-y-auto max-h-[110px] pr-1" id="pie-legend">
                  {departmentData.map((entry, i) => (
                    <div key={i} className="flex items-center justify-between text-xs font-semibold">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
                        <span className="text-slate-600 truncate max-w-[90px]">{entry.name}</span>
                      </div>
                      <span className="font-mono text-slate-800">{entry.value}h</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-slate-400">
                <Activity className="w-8 h-8 text-slate-300 mb-2" />
                <p className="text-xs font-semibold">Sem dados nesta semana</p>
              </div>
            )}
          </div>
        )}

        {/* Bento Card 7: Feed de Últimos Lançamentos (col-span-full) */}
        <div className="col-span-full bg-white rounded-2xl shadow-sm border border-slate-100 p-6 flex flex-col gap-6" id="bento-card-recent-feed">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-500" />
                Feed de Últimos Lançamentos
              </h3>
              <p className="text-xs text-slate-400 font-medium">Últimos registros inseridos no sistema com saldo e atrasos calculados em tempo real</p>
            </div>
            <button 
              type="button"
              onClick={() => onTabChange("logs")}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-500 flex items-center gap-1 hover:underline cursor-pointer"
            >
              Ver Histórico Completo
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {recentRecords.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {recentRecords.map((record) => {
                const emp = employees.find((e) => e.id === record.employee_id);
                if (!emp) return null;

                const details = calculateRecordDetails(record);

                return (
                  <div key={record.id} className="bg-slate-50 border border-slate-100/80 hover:border-indigo-100 hover:bg-indigo-50/5 p-4 rounded-xl transition-all flex flex-col justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <img 
                        src={emp.avatar_url || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150"} 
                        alt={emp.name} 
                        className="w-8 h-8 rounded-full object-cover"
                      />
                      <div className="truncate">
                        <span className="font-bold text-xs text-slate-800 block truncate leading-tight">{emp.name}</span>
                        <span className="text-[10px] text-slate-400 font-semibold">{emp.department}</span>
                      </div>
                    </div>

                    <div className="space-y-1.5 border-y border-slate-100 py-2.5 my-1">
                      <div className="flex justify-between text-[11px] font-semibold text-slate-500">
                        <span>Entrada:</span>
                        <span className="font-mono">{new Date(record.clock_in).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
                      </div>
                      <div className="flex justify-between text-[11px] font-semibold text-slate-500">
                        <span>Líquido:</span>
                        <span className="font-mono text-slate-700">{formatMinutesStandard(details.workedMinutes)}</span>
                      </div>
                      <div className="flex justify-between text-[11px] font-semibold">
                        <span>Saldo:</span>
                        <span className={`font-mono font-bold ${
                          details.balanceMinutes >= 0 ? "text-emerald-600" : "text-rose-600"
                        }`}>
                          {formatMinutesWithSign(details.balanceMinutes)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[10px]">
                      <span className={`font-bold px-1.5 py-0.5 rounded ${
                        record.status === "Active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                      }`}>
                        {record.status === "Active" ? "Ativo" : "Concluído"}
                      </span>
                      {details.delayMinutes > 0 ? (
                        <span className="text-rose-500 font-bold bg-rose-50 border border-rose-100 px-1.5 py-0.5 rounded">
                          Atraso ({formatMinutesStandard(details.delayMinutes)})
                        </span>
                      ) : (
                        <span className="text-slate-400 font-medium">Sem atraso</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 bg-slate-50/50 rounded-xl border border-dashed border-slate-100 text-slate-400 font-semibold text-xs">
              Nenhum registro lançado recentemente.
            </div>
          )}
        </div>

      </div>

      {/* Currently Clocked-In Team Section */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6" id="dashboard-active-team">
        <div className="flex justify-between items-center mb-6">
          <div>
            <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
              <Activity className="w-5 h-5 text-indigo-500" />
              Active Shift Trackers
            </h3>
            <p className="text-xs text-slate-400 font-medium">Real-time listing of team members clocked in right now</p>
          </div>
          
          <button 
            type="button"
            onClick={() => onTabChange("punch")}
            className="text-xs font-bold text-indigo-600 hover:text-indigo-500 flex items-center gap-1 hover:underline cursor-pointer"
          >
            Go to Punch Station
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {activeShifts.length > 0 ? (
          <div className="overflow-x-auto" id="dashboard-active-table-container">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 text-xs font-bold uppercase tracking-wider">
                  <th className="pb-4">Employee</th>
                  <th className="pb-4">Clocked In At</th>
                  <th className="pb-4">Active Task notes</th>
                  <th className="pb-4 text-right">Timer Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-sm font-semibold">
                {activeShifts.map((record) => {
                  const emp = employees.find((e) => e.id === record.employee_id);
                  const isBreak = record.breaks.some((b) => !b.end);

                  if (!emp) return null;

                  return (
                    <tr key={record.id} className="text-slate-700">
                      <td className="py-4 flex items-center gap-3">
                        <img 
                          src={emp.avatar_url || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150"} 
                          alt={emp.name} 
                          className="w-9 h-9 rounded-full object-cover ring-2 ring-indigo-50"
                        />
                        <div>
                          <span className="font-bold text-slate-800 block leading-tight">{emp.name}</span>
                          <span className="text-xs text-slate-400 font-medium">{emp.role} • {emp.department}</span>
                        </div>
                      </td>
                      <td className="py-4">
                        <span className="font-mono text-slate-600 text-xs bg-slate-50 border border-slate-100 px-2 py-1 rounded-md">
                          {new Date(record.clock_in).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </td>
                      <td className="py-4 max-w-[240px] truncate text-slate-500 text-xs">
                        {record.notes || <span className="italic text-slate-300">No shift log task descriptions added</span>}
                      </td>
                      <td className="py-4 text-right">
                        {isBreak ? (
                          <span className="bg-amber-50 text-amber-700 border border-amber-100 rounded-full px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1.5 animate-pulse">
                            <Coffee className="w-3 h-3" />
                            ON BREAK
                          </span>
                        ) : (
                          <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-full px-2.5 py-1 text-xs font-bold inline-flex items-center gap-1.5 animate-pulse">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            WORKING
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-10 bg-slate-50/50 rounded-xl border border-dashed border-slate-100 text-slate-400 font-semibold text-sm">
            Everyone is currently clocked out. No active shifts running.
          </div>
        )}
      </div>
    </div>
  );
}
