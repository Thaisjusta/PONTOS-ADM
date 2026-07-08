"use client";

import React, { useState } from "react";
import { 
  FileClock, 
  Trash2, 
  Edit, 
  Search, 
  Plus, 
  Check, 
  X, 
  User, 
  Clock, 
  Calendar,
  FileText,
  AlertCircle
} from "lucide-react";
import { Employee, TimeRecord, BreakRecord } from "../lib/supabase";
import { 
  calculateRecordDetails, 
  formatMinutesWithSign, 
  formatMinutesStandard 
} from "../lib/calculations";

interface HistoryLogProps {
  employees: Employee[];
  records: TimeRecord[];
  onSaveRecord: (record: TimeRecord) => Promise<TimeRecord>;
  onDeleteRecord: (id: string) => Promise<boolean>;
}

export default function HistoryLog({
  employees,
  records,
  onSaveRecord,
  onDeleteRecord,
}: HistoryLogProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editingRecord, setEditingRecord] = useState<TimeRecord | null>(null);

  // Form State
  const [employeeId, setEmployeeId] = useState("");
  const [clockInDate, setClockInDate] = useState("");
  const [clockInTime, setClockInTime] = useState("");
  const [clockOutDate, setClockOutDate] = useState("");
  const [clockOutTime, setClockOutTime] = useState("");
  const [notes, setNotes] = useState("");
  const [breaksCount, setBreaksCount] = useState(0);
  const [breaksMins, setBreaksMins] = useState(0);
  
  const [formError, setFormError] = useState("");

  const handleOpenAdd = () => {
    setEditingRecord(null);
    setEmployeeId(employees[0]?.id || "");
    const todayStr = new Date().toISOString().split("T")[0];
    setClockInDate(todayStr);
    setClockInTime("09:00");
    setClockOutDate(todayStr);
    setClockOutTime("17:00");
    setNotes("");
    setBreaksCount(0);
    setBreaksMins(0);
    setFormError("");
    setIsEditing(true);
  };

  const handleOpenEdit = (rec: TimeRecord) => {
    setEditingRecord(rec);
    setEmployeeId(rec.employee_id);
    
    // Parse clock in
    const inDate = new Date(rec.clock_in);
    setClockInDate(inDate.toISOString().split("T")[0]);
    setClockInTime(inDate.toTimeString().slice(0, 5));

    // Parse clock out
    if (rec.clock_out) {
      const outDate = new Date(rec.clock_out);
      setClockOutDate(outDate.toISOString().split("T")[0]);
      setClockOutTime(outDate.toTimeString().slice(0, 5));
    } else {
      setClockOutDate("");
      setClockOutTime("");
    }

    setNotes(rec.notes || "");
    setBreaksCount(rec.breaks.length);
    
    // Sum break minutes
    let sumMs = 0;
    rec.breaks.forEach((b) => {
      const start = new Date(b.start);
      const end = b.end ? new Date(b.end) : new Date();
      sumMs += end.getTime() - start.getTime();
    });
    setBreaksMins(Math.floor(sumMs / (1000 * 60)));
    
    setFormError("");
    setIsEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeId) return setFormError("Employee selection is required");
    if (!clockInDate || !clockInTime) return setFormError("Clock in date and time are required");

    const inDateTimeStr = `${clockInDate}T${clockInTime}:00`;
    const clockInDateTime = new Date(inDateTimeStr);

    let clockOutDateTimeStr: string | undefined = undefined;
    let totalHours: number | undefined = undefined;
    let status: "Active" | "Completed" = "Active";

    if (clockOutDate && clockOutTime) {
      clockOutDateTimeStr = `${clockOutDate}T${clockOutTime}:00`;
      const outTime = new Date(clockOutDateTimeStr);
      
      if (outTime <= clockInDateTime) {
        return setFormError("Clock out time must be after Clock in time");
      }

      status = "Completed";

      // Recreate break record mock based on input breaks
      const breakMs = breaksMins * 60 * 1000;
      const totalShiftMs = outTime.getTime() - clockInDateTime.getTime();
      const workingMs = Math.max(0, totalShiftMs - breakMs);
      totalHours = parseFloat((workingMs / (1000 * 60 * 60)).toFixed(2));
    }

    // Build mock breaks array
    const breaksArray: BreakRecord[] = [];
    if (breaksCount > 0 && clockOutDateTimeStr) {
      const outTimeObj = new Date(clockOutDateTimeStr);
      const shiftMinsTotal = (outTimeObj.getTime() - clockInDateTime.getTime()) / (1000 * 60);
      const breakEachMins = breaksMins / breaksCount;

      for (let i = 0; i < breaksCount; i++) {
        // Place breaks staggered across shift
        const fraction = (i + 1) / (breaksCount + 1);
        const minsOffset = shiftMinsTotal * fraction;
        const breakStart = new Date(clockInDateTime.getTime() + minsOffset * 60 * 1000);
        const breakEnd = new Date(breakStart.getTime() + breakEachMins * 60 * 1000);
        
        breaksArray.push({
          start: breakStart.toISOString(),
          end: breakEnd.toISOString(),
        });
      }
    }

    const payload: TimeRecord = {
      id: editingRecord ? editingRecord.id : "rec-" + Date.now(),
      employee_id: employeeId,
      clock_in: clockInDateTime.toISOString(),
      clock_out: clockOutDateTimeStr ? new Date(clockOutDateTimeStr).toISOString() : undefined,
      breaks: editingRecord ? editingRecord.breaks : breaksArray,
      notes: notes,
      total_hours: totalHours,
      status: status,
    };

    try {
      await onSaveRecord(payload);
      setIsEditing(false);
    } catch (err) {
      setFormError("Failed to save shift log. Try again.");
    }
  };

  const filteredRecords = records.filter((rec) => {
    const emp = employees.find((e) => e.id === rec.employee_id);
    if (!emp) return false;
    const search = searchTerm.toLowerCase();
    return (
      emp.name.toLowerCase().includes(search) ||
      emp.department.toLowerCase().includes(search) ||
      (rec.notes || "").toLowerCase().includes(search)
    );
  });

  return (
    <div className="space-y-6" id="history-log-container">
      {/* Top Header Station */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-100" id="history-header">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search shift records by employee name, department, task logs..."
            className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-2.5 pl-11 pr-4 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all placeholder-slate-400"
          />
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2.5 px-5 rounded-xl text-sm flex items-center justify-center gap-2 shadow-sm shadow-indigo-600/10 active:scale-95 transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Log Manual Shift
        </button>
      </div>

      {isEditing ? (
        /* Manual addition and Edit Form overlay */
        <div className="bg-white rounded-2xl border border-indigo-100 shadow-md p-8 animate-fadeIn" id="history-edit-form">
          <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-100">
            <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <FileClock className="w-5 h-5 text-indigo-500" />
              {editingRecord ? "Adjust Shift Record" : "Manually Insert Time Log"}
            </h3>
            <button 
              onClick={() => setIsEditing(false)}
              className="text-slate-400 hover:text-slate-600 p-1.5 hover:bg-slate-50 rounded-lg transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {formError && (
            <div className="p-4 bg-rose-50 border border-rose-100 text-rose-800 text-sm rounded-xl mb-6 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              {formError}
            </div>
          )}

          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Employee profile selector */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" />
                Employee Profile
              </label>
              <select
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                disabled={!!editingRecord}
                className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-3 px-4 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-indigo-500 outline-none disabled:bg-slate-100 disabled:text-slate-400"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.department} - {emp.role})
                  </option>
                ))}
              </select>
            </div>

            {/* Shift notes */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                Activity Log / Shift notes
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Regular software engineering tasks completed"
                className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-3 px-4 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            {/* Clock-In Date & Time */}
            <div className="space-y-4 bg-slate-50/50 p-5 rounded-2xl border border-slate-100">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-indigo-500" />
                Clock-In Boundary
              </span>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Date</label>
                  <input
                    type="date"
                    value={clockInDate}
                    onChange={(e) => setClockInDate(e.target.value)}
                    className="w-full bg-white border border-slate-200 text-slate-700 py-2.5 px-3 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Time</label>
                  <input
                    type="time"
                    value={clockInTime}
                    onChange={(e) => setClockInTime(e.target.value)}
                    className="w-full bg-white border border-slate-200 text-slate-700 py-2.5 px-3 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Clock-Out Date & Time */}
            <div className="space-y-4 bg-slate-50/50 p-5 rounded-2xl border border-slate-100">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-rose-500" />
                Clock-Out Boundary (Leave blank if shift is active)
              </span>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Date</label>
                  <input
                    type="date"
                    value={clockOutDate}
                    onChange={(e) => setClockOutDate(e.target.value)}
                    className="w-full bg-white border border-slate-200 text-slate-700 py-2.5 px-3 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Time</label>
                  <input
                    type="time"
                    value={clockOutTime}
                    onChange={(e) => setClockOutTime(e.target.value)}
                    className="w-full bg-white border border-slate-200 text-slate-700 py-2.5 px-3 rounded-lg text-xs font-semibold focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Breaks Control */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Total Breaks Count</label>
              <input
                type="number"
                min="0"
                value={breaksCount}
                onChange={(e) => setBreaksCount(Math.max(0, Number(e.target.value)))}
                className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-3 px-4 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            {/* Breaks Minutes */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Total Breaks Duration (minutes)</label>
              <input
                type="number"
                min="0"
                value={breaksMins}
                onChange={(e) => setBreaksMins(Math.max(0, Number(e.target.value)))}
                className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-3 px-4 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            <div className="md:col-span-2 flex justify-end gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsEditing(false)}
                className="py-3 px-6 bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold rounded-xl text-sm cursor-pointer transition-all active:scale-95"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="py-3 px-6 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-sm flex items-center gap-1.5 shadow-sm shadow-indigo-600/10 cursor-pointer transition-all active:scale-95"
              >
                <Check className="w-4 h-4" />
                Commit Time Log
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Main Audit History Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6" id="history-log-table">
        <div className="mb-6">
          <h3 className="text-lg font-bold text-slate-800">Corporate Shift Ledger</h3>
          <p className="text-xs text-slate-400 font-medium">Immutable audit trails of completed and active team hours</p>
        </div>

        {filteredRecords.length > 0 ? (
          <div className="overflow-x-auto" id="history-table-container">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 text-xs font-bold uppercase tracking-wider">
                  <th className="pb-4">Employee</th>
                  <th className="pb-4">Clock In</th>
                  <th className="pb-4">Clock Out</th>
                  <th className="pb-4">Breaks</th>
                  <th className="pb-4">Atraso</th>
                  <th className="pb-4">Saída Ant.</th>
                  <th className="pb-4">Jornada Líquida</th>
                  <th className="pb-4">Saldo Diário</th>
                  <th className="pb-4">Status</th>
                  <th className="pb-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-sm font-semibold">
                {filteredRecords.map((record) => {
                  const emp = employees.find((e) => e.id === record.employee_id);

                  if (!emp) return null;

                  const details = calculateRecordDetails(record);

                  return (
                    <tr key={record.id} className="text-slate-700 hover:bg-slate-50/20 transition-all">
                      <td className="py-4 flex items-center gap-2.5">
                        <img 
                          src={emp.avatar_url || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150"} 
                          alt={emp.name} 
                          className="w-8 h-8 rounded-full object-cover"
                        />
                        <div>
                          <span className="font-bold text-slate-800 block leading-tight">{emp.name}</span>
                          <span className="text-[10px] text-slate-400 font-semibold">{emp.role} • {emp.department}</span>
                        </div>
                      </td>
                      <td className="py-4">
                        <span className="font-mono text-slate-600 text-xs bg-slate-50 border border-slate-100 px-2 py-1 rounded-md">
                          {new Date(record.clock_in).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </td>
                      <td className="py-4">
                        {record.clock_out ? (
                          <span className="font-mono text-slate-600 text-xs bg-slate-50 border border-slate-100 px-2 py-1 rounded-md">
                            {new Date(record.clock_out).toLocaleString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                          </span>
                        ) : (
                          <span className="text-slate-300 italic text-xs">Ongoing shift</span>
                        )}
                      </td>
                      <td className="py-4 text-xs font-mono text-slate-500">
                        {record.breaks.length} ({details.breakMinutes}m)
                      </td>
                      <td className="py-4 text-xs font-mono">
                        {details.delayMinutes > 0 ? (
                          <span className="text-rose-600 bg-rose-50 border border-rose-100 px-1.5 py-0.5 rounded">
                            {formatMinutesStandard(details.delayMinutes)}
                          </span>
                        ) : (
                          <span className="text-slate-400">--</span>
                        )}
                      </td>
                      <td className="py-4 text-xs font-mono">
                        {details.earlyDepartureMinutes > 0 ? (
                          <span className="text-amber-600 bg-amber-50 border border-amber-100 px-1.5 py-0.5 rounded">
                            {formatMinutesStandard(details.earlyDepartureMinutes)}
                          </span>
                        ) : (
                          <span className="text-slate-400">--</span>
                        )}
                      </td>
                      <td className="py-4 font-mono font-bold text-slate-800">
                        {formatMinutesStandard(details.workedMinutes)}
                      </td>
                      <td className="py-4 font-mono font-bold">
                        <span className={details.balanceMinutes >= 0 ? "text-emerald-600" : "text-rose-600"}>
                          {formatMinutesWithSign(details.balanceMinutes)}
                        </span>
                      </td>
                      <td className="py-4">
                        {record.status === "Active" ? (
                          <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-full px-2 py-0.5 text-xs font-bold inline-flex items-center gap-1">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            Active
                          </span>
                        ) : (
                          <span className="bg-slate-100 text-slate-600 border border-slate-200 rounded-full px-2 py-0.5 text-xs font-bold">
                            Completed
                          </span>
                        )}
                      </td>
                      <td className="py-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(record)}
                            className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-lg transition-all"
                            title="Adjust log"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (confirm("Are you sure you want to delete this shift record permanently?")) {
                                await onDeleteRecord(record.id);
                              }
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-50 rounded-lg transition-all"
                            title="Prune log"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-12 text-slate-400 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 flex flex-col items-center justify-center">
            <FileClock className="w-10 h-10 text-slate-300 mb-3" />
            <p className="font-semibold text-slate-600">No shift records found in ledger</p>
            <p className="text-xs text-slate-400 mt-1">Try logging a manual shift above or search another term</p>
          </div>
        )}
      </div>
    </div>
  );
}
