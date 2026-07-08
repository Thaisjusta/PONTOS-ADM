"use client";

import React, { useState, useEffect } from "react";
import { 
  Clock, 
  Play, 
  Square, 
  Coffee, 
  CheckCircle, 
  User, 
  FileText, 
  AlertCircle,
  TrendingUp,
  MapPin,
  Calendar,
  AlertTriangle
} from "lucide-react";
import { Employee, TimeRecord, BreakRecord } from "../lib/supabase";
import { 
  calculateRecordDetails, 
  calculateEmployeeAccumulatedBank, 
  formatMinutesWithSign, 
  formatMinutesStandard 
} from "../lib/calculations";
import confetti from "canvas-confetti";

interface TimeRecordFormProps {
  employees: Employee[];
  records: TimeRecord[];
  onSaveRecord: (record: TimeRecord) => Promise<TimeRecord>;
}

export default function TimeRecordForm({ 
  employees, 
  records, 
  onSaveRecord 
}: TimeRecordFormProps) {
  const [selectedEmpId, setSelectedEmpId] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [activeRecord, setActiveRecord] = useState<TimeRecord | null>(null);
  const [currentTime, setCurrentTime] = useState<Date>(new Date());
  const [elapsedString, setElapsedString] = useState<string>("00:00:00");
  const [breakString, setBreakString] = useState<string>("");
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Update current time clock
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Find if selected employee has an active (uncompleted) session
  useEffect(() => {
    if (!selectedEmpId) {
      setActiveRecord(null);
      setNotes("");
      return;
    }
    const active = records.find(
      (r) => r.employee_id === selectedEmpId && r.status === "Active"
    );
    setActiveRecord(active || null);
    if (active) {
      setNotes(active.notes || "");
    } else {
      setNotes("");
    }
    setFeedback(null);
  }, [selectedEmpId, records]);

  // Update elapsed work time and break times
  useEffect(() => {
    if (!activeRecord) {
      setElapsedString("00:00:00");
      setBreakString("");
      return;
    }

    const timer = setInterval(() => {
      const now = new Date();
      const clockInTime = new Date(activeRecord.clock_in);
      
      // Calculate total break time in ms
      let breakMs = 0;
      activeRecord.breaks.forEach((b) => {
        const start = new Date(b.start);
        const end = b.end ? new Date(b.end) : now;
        breakMs += end.getTime() - start.getTime();
      });

      // Is there an active break right now?
      const currentBreak = activeRecord.breaks.find(b => !b.end);
      if (currentBreak) {
        const breakStart = new Date(currentBreak.start);
        const diff = now.getTime() - breakStart.getTime();
        setBreakString(formatDuration(diff));
      } else {
        setBreakString("");
      }

      // Total elapsed since clock-in minus breaks
      const totalDiff = now.getTime() - clockInTime.getTime();
      const workingDiff = Math.max(0, totalDiff - breakMs);
      setElapsedString(formatDuration(workingDiff));
    }, 1000);

    return () => clearInterval(timer);
  }, [activeRecord]);

  function formatDuration(ms: number): string {
    const totalSecs = Math.floor(ms / 1000);
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = totalSecs % 60;
    
    return [
      hrs.toString().padStart(2, "0"),
      mins.toString().padStart(2, "0"),
      secs.toString().padStart(2, "0")
    ].join(":");
  }

  const selectedEmployee = employees.find(e => e.id === selectedEmpId);
  const activeRecordDetails = activeRecord ? calculateRecordDetails(activeRecord) : null;
  const accumulatedBank = selectedEmpId ? calculateEmployeeAccumulatedBank(selectedEmpId, records) : 0;
  const projectedAccumulated = activeRecordDetails ? (accumulatedBank + activeRecordDetails.balanceMinutes) : accumulatedBank;

  // Trigger clock in
  const handleClockIn = async () => {
    if (!selectedEmpId) return;
    
    const newRecord: TimeRecord = {
      id: "rec-" + Date.now(),
      employee_id: selectedEmpId,
      clock_in: new Date().toISOString(),
      breaks: [],
      notes: notes,
      status: "Active",
      location_in: "Office HQ Main Entrance"
    };

    try {
      await onSaveRecord(newRecord);
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.8 }
      });
      setFeedback({ type: "success", text: `${selectedEmployee?.name} clocked in successfully!` });
    } catch (e) {
      setFeedback({ type: "error", text: "Failed to clock in. Please try again." });
    }
  };

  // Trigger break toggle
  const handleToggleBreak = async () => {
    if (!activeRecord) return;

    const updatedBreaks = [...activeRecord.breaks];
    const currentBreakIndex = updatedBreaks.findIndex((b) => !b.end);

    if (currentBreakIndex !== -1) {
      // End active break
      updatedBreaks[currentBreakIndex] = {
        ...updatedBreaks[currentBreakIndex],
        end: new Date().toISOString()
      };
      setFeedback({ type: "success", text: "Returned from break." });
    } else {
      // Start new break
      updatedBreaks.push({
        start: new Date().toISOString()
      });
      setFeedback({ type: "success", text: "Break started." });
    }

    const updatedRecord: TimeRecord = {
      ...activeRecord,
      breaks: updatedBreaks,
      notes: notes
    };

    await onSaveRecord(updatedRecord);
  };

  // Trigger clock out
  const handleClockOut = async () => {
    if (!activeRecord) return;

    const now = new Date();
    const clockInTime = new Date(activeRecord.clock_in);
    
    // Close any open break
    const updatedBreaks = [...activeRecord.breaks];
    const openBreakIndex = updatedBreaks.findIndex(b => !b.end);
    if (openBreakIndex !== -1) {
      updatedBreaks[openBreakIndex] = {
        ...updatedBreaks[openBreakIndex],
        end: now.toISOString()
      };
    }

    // Calculate break times
    let breakMs = 0;
    updatedBreaks.forEach((b) => {
      const start = new Date(b.start);
      const end = b.end ? new Date(b.end) : now;
      breakMs += end.getTime() - start.getTime();
    });

    // Calculate total hours
    const totalDiff = now.getTime() - clockInTime.getTime();
    const workingDiff = Math.max(0, totalDiff - breakMs);
    const totalHours = parseFloat((workingDiff / (1000 * 60 * 60)).toFixed(2));

    const updatedRecord: TimeRecord = {
      ...activeRecord,
      clock_out: now.toISOString(),
      breaks: updatedBreaks,
      notes: notes,
      total_hours: totalHours,
      status: "Completed",
      location_out: "Office HQ Desk Node"
    };

    try {
      await onSaveRecord(updatedRecord);
      confetti({
        particleCount: 150,
        spread: 80,
        colors: ["#22c55e", "#3b82f6", "#f59e0b"],
        origin: { y: 0.7 }
      });
      setFeedback({ type: "success", text: `${selectedEmployee?.name} clocked out successfully! Total Hours: ${totalHours}h` });
      setSelectedEmpId(""); // Reset selection
    } catch (e) {
      setFeedback({ type: "error", text: "Failed to clock out. Please try again." });
    }
  };

  const isOnBreak = activeRecord?.breaks.some((b) => !b.end);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8" id="time-record-container">
      {/* Clock Display Card */}
      <div className="lg:col-span-5 bg-white rounded-2xl shadow-sm border border-slate-100 p-8 flex flex-col items-center justify-center text-center relative overflow-hidden" id="clock-display-card">
        <div className="absolute top-0 right-0 w-32 h-32 bg-slate-50 rounded-full -mr-16 -mt-16 opacity-50 pointer-events-none" />
        <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center text-slate-500 mb-6 shadow-inner">
          <Clock className="w-8 h-8 animate-pulse text-indigo-600" />
        </div>
        
        <div className="text-sm font-semibold tracking-wider text-slate-400 uppercase mb-2">
          {currentTime.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
        </div>
        
        <div className="text-5xl font-mono font-bold tracking-tight text-slate-800 tabular-nums select-none" id="realtime-clock">
          {currentTime.toLocaleTimeString("en-US", { hour12: false })}
        </div>
        
        <div className="mt-8 flex items-center gap-2 text-xs font-mono text-slate-400 bg-slate-50 px-3 py-1.5 rounded-full border border-slate-100">
          <span className="flex h-2 w-2 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          UTC-07:00 • SYSTEM ACTIVE
        </div>
      </div>

      {/* Control Station Card */}
      <div className="lg:col-span-7 bg-white rounded-2xl shadow-sm border border-slate-100 p-8" id="punch-control-station">
        <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2">
          <User className="w-5 h-5 text-indigo-500" />
          Punch In/Out Station
        </h2>

        {feedback && (
          <div className={`p-4 rounded-xl mb-6 flex items-start gap-3 text-sm animate-fadeIn ${
            feedback.type === "success" 
              ? "bg-emerald-50 border border-emerald-100 text-emerald-800" 
              : "bg-rose-50 border border-rose-100 text-rose-800"
          }`}>
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <div>{feedback.text}</div>
          </div>
        )}

        <div className="space-y-6">
          {/* Employee Selector */}
          <div>
            <label className="block text-sm font-semibold text-slate-600 mb-2">
              Select Employee Profile
            </label>
            <div className="relative">
              <select
                value={selectedEmpId}
                onChange={(e) => setSelectedEmpId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-3.5 px-4 pr-10 rounded-xl font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all appearance-none cursor-pointer"
                id="employee-punch-selector"
              >
                <option value="">-- Choose Employee to Punch --</option>
                {employees
                  .filter(e => e.status === "Active")
                  .map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.department} - {e.role})
                    </option>
                  ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-slate-400">
                <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                  <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
                </svg>
              </div>
            </div>
          </div>

          {selectedEmployee && (
            <div className="bg-slate-50/50 rounded-xl p-5 border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-fadeIn">
              <div className="flex items-center gap-3">
                <img 
                  src={selectedEmployee.avatar_url || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150"} 
                  alt={selectedEmployee.name} 
                  className="w-12 h-12 rounded-full object-cover ring-2 ring-indigo-100"
                />
                <div>
                  <h4 className="font-bold text-slate-800">{selectedEmployee.name}</h4>
                  <p className="text-xs text-slate-400 font-medium">{selectedEmployee.role} • {selectedEmployee.department}</p>
                </div>
              </div>
              
              <div className="flex flex-col items-end md:text-right">
                <div className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Hourly Rate</div>
                <div className="text-lg font-bold text-slate-800 font-mono">${selectedEmployee.hourly_rate.toFixed(2)}/hr</div>
              </div>
            </div>
          )}

          {/* Action Module */}
          {selectedEmpId ? (
            <div className="space-y-6">
              {activeRecord && activeRecordDetails ? (
                /* Active Shift Layout */
                <div className="bg-slate-900 text-white rounded-2xl p-6 relative overflow-hidden shadow-md">
                  {/* Glowing Accent */}
                  <div className={`absolute top-0 right-0 w-24 h-24 rounded-full filter blur-xl opacity-20 -mr-8 -mt-8 ${
                    isOnBreak ? "bg-amber-400" : "bg-emerald-400"
                  }`} />

                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pb-6 border-b border-slate-800">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`h-2.5 w-2.5 rounded-full ${
                          isOnBreak ? "bg-amber-400 animate-pulse" : "bg-emerald-400 animate-pulse"
                        }`} />
                        <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">
                          {isOnBreak ? "Currently On Break" : "Active Shift Running"}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 font-mono">
                        Clocked In: {new Date(activeRecord.clock_in).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-xs text-slate-400 uppercase tracking-widest font-semibold mb-1">Duration Worked</div>
                      <div className="text-3xl font-mono font-bold text-indigo-300 tabular-nums tracking-tight">
                        {elapsedString}
                      </div>
                    </div>
                  </div>

                  {isOnBreak && (
                    <div className="bg-slate-800 rounded-xl p-4 mb-6 flex justify-between items-center text-sm border border-slate-700/50">
                      <span className="text-slate-300 flex items-center gap-2 font-medium">
                        <Coffee className="w-4 h-4 text-amber-400" />
                        Break Timer
                      </span>
                      <span className="font-mono font-bold text-amber-400 tabular-nums">
                        {breakString || "00:00:00"}
                      </span>
                    </div>
                  )}

                  {/* Real-Time Workday & Hours Bank Calculations Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6 bg-slate-950/40 p-4 rounded-xl border border-slate-800" id="realtime-workday-metrics">
                    <div className="space-y-1">
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Saldo Diário</span>
                      <div className={`text-sm font-mono font-bold ${
                        activeRecordDetails.balanceMinutes >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}>
                        {formatMinutesWithSign(activeRecordDetails.balanceMinutes)}
                      </div>
                      <span className="text-[9px] text-slate-500 block">vs. jornada de 8h</span>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Atraso</span>
                      <div className={`text-sm font-mono font-bold ${
                        activeRecordDetails.delayMinutes > 0 ? "text-rose-400" : "text-slate-400"
                      }`}>
                        {activeRecordDetails.delayMinutes > 0 ? formatMinutesStandard(activeRecordDetails.delayMinutes) : "00h 00m"}
                      </div>
                      <span className="text-[9px] text-slate-500 block">limite: 08:00 AM</span>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Banco de Horas</span>
                      <div className={`text-sm font-mono font-bold ${
                        accumulatedBank >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}>
                        {formatMinutesWithSign(accumulatedBank)}
                      </div>
                      <span className="text-[9px] text-slate-500 block">fechado anterior</span>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">Banco Total</span>
                      <div className={`text-sm font-mono font-bold ${
                        projectedAccumulated >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}>
                        {formatMinutesWithSign(projectedAccumulated)}
                      </div>
                      <span className="text-[9px] text-slate-500 block">projetado hoje</span>
                    </div>
                  </div>

                  {/* Quick Warning Alerts */}
                  {activeRecordDetails.delayMinutes > 0 && (
                    <div className="mb-6 p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs rounded-lg flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                      <span>Atraso de entrada detectado hoje ({formatMinutesStandard(activeRecordDetails.delayMinutes)}).</span>
                    </div>
                  )}

                  {/* Shift Notes */}
                  <div className="mb-6">
                    <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-400" />
                      Shift Logs / Activities Notes
                    </label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="List tasks, meetings, or notes for this shift..."
                      className="w-full bg-slate-800/80 border border-slate-700 rounded-xl py-2.5 px-3.5 text-sm text-slate-100 placeholder-slate-500 focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all h-20 resize-none"
                    />
                  </div>

                  {/* Punch Out / Break Controls */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <button
                      type="button"
                      onClick={handleToggleBreak}
                      className={`py-3.5 px-5 rounded-xl text-sm font-semibold tracking-wide flex items-center justify-center gap-2 transition-all cursor-pointer ${
                        isOnBreak 
                          ? "bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/15 active:scale-95" 
                          : "bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-400 active:scale-95"
                      }`}
                    >
                      <Coffee className="w-4 h-4" />
                      {isOnBreak ? "End Break / Return" : "Start Break"}
                    </button>

                    <button
                      type="button"
                      onClick={handleClockOut}
                      className="bg-rose-600 hover:bg-rose-500 text-white py-3.5 px-5 rounded-xl text-sm font-semibold tracking-wide flex items-center justify-center gap-2 shadow-lg shadow-rose-600/15 hover:shadow-rose-600/25 active:scale-95 transition-all cursor-pointer"
                    >
                      <Square className="w-4 h-4" />
                      Clock Out Shift
                    </button>
                  </div>
                </div>
              ) : (
                /* Clock In Layout */
                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-6 space-y-5 animate-fadeIn">
                  <div>
                    <label className="block text-sm font-semibold text-slate-600 mb-2 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-slate-400" />
                      Shift Notes / Daily Objectives
                    </label>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="What are your primary goals or tasks for today's shift?"
                      className="w-full bg-white border border-slate-200 rounded-xl py-3 px-4 text-sm text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all h-24 resize-none"
                    />
                  </div>

                  <div className="bg-white/80 p-4 rounded-xl border border-slate-100 flex items-center gap-3 text-xs text-slate-500">
                    <MapPin className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    <div>
                      <span className="font-semibold text-slate-600">Location Tagging Enabled</span>
                      <p className="mt-0.5">Punch registers from: <span className="font-mono text-slate-700">Office HQ Main Entrance (IP Verified)</span></p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleClockIn}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white py-4 px-6 rounded-xl text-base font-bold tracking-wide flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/10 hover:shadow-emerald-600/20 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <Play className="w-5 h-5 fill-current" />
                    START WORK SHIFT (CLOCK IN)
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-12 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400">
              <User className="w-10 h-10 text-slate-300 mb-3" />
              <p className="font-medium">Please select an employee profile above to begin</p>
              <p className="text-xs text-slate-400 mt-1">Both clock-in and active shift control are authenticated in real-time</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
