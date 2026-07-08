"use client";

import React, { useState } from "react";
import { 
  FileText, 
  Download, 
  Calendar, 
  User, 
  DollarSign, 
  Clock, 
  Search, 
  PieChart,
  RefreshCw,
  FileSpreadsheet
} from "lucide-react";
import { Employee, TimeRecord } from "../lib/supabase";

interface ReportsProps {
  employees: Employee[];
  records: TimeRecord[];
}

export default function Reports({ employees, records }: ReportsProps) {
  const [filterEmployeeId, setFilterEmployeeId] = useState("all");
  const [dateRange, setDateRange] = useState("this-week");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const getFilteredRecords = () => {
    let list = records.filter((r) => r.status === "Completed");

    // Employee Filter
    if (filterEmployeeId !== "all") {
      list = list.filter((r) => r.employee_id === filterEmployeeId);
    }

    // Date Range Filter
    const now = new Date();
    let startLimit = new Date();
    let useLimit = true;

    if (dateRange === "this-week") {
      const currentDay = now.getDay();
      const distance = currentDay === 0 ? 6 : currentDay - 1; // start from Monday
      startLimit = new Date(now.setDate(now.getDate() - distance));
      startLimit.setHours(0, 0, 0, 0);
    } else if (dateRange === "this-month") {
      startLimit = new Date(now.getFullYear(), now.getMonth(), 1);
      startLimit.setHours(0, 0, 0, 0);
    } else if (dateRange === "last-month") {
      startLimit = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      startLimit.setHours(0, 0, 0, 0);
      const endLimit = new Date(now.getFullYear(), now.getMonth(), 0);
      endLimit.setHours(23, 59, 59, 999);
      list = list.filter((r) => r.clock_out && new Date(r.clock_out) >= startLimit && new Date(r.clock_out) <= endLimit);
      useLimit = false;
    } else if (dateRange === "custom") {
      if (startDate) {
        const s = new Date(startDate);
        s.setHours(0, 0, 0, 0);
        list = list.filter((r) => r.clock_out && new Date(r.clock_out) >= s);
      }
      if (endDate) {
        const e = new Date(endDate);
        e.setHours(23, 59, 59, 999);
        list = list.filter((r) => r.clock_out && new Date(r.clock_out) <= e);
      }
      useLimit = false;
    } else {
      useLimit = false;
    }

    if (useLimit) {
      list = list.filter((r) => r.clock_out && new Date(r.clock_out) >= startLimit);
    }

    return list;
  };

  const filteredRecords = getFilteredRecords();

  // Calculations
  const totalHours = filteredRecords.reduce((acc, r) => acc + (r.total_hours || 0), 0);
  
  const totalPayroll = filteredRecords.reduce((acc, r) => {
    const emp = employees.find((e) => e.id === r.employee_id);
    const rate = emp ? emp.hourly_rate : 30;
    return acc + ((r.total_hours || 0) * rate);
  }, 0);

  const completedShiftsCount = filteredRecords.length;
  const avgShiftHours = completedShiftsCount > 0 ? (totalHours / completedShiftsCount) : 0;

  // Calculate breaks details for a record
  const getBreakSummary = (record: TimeRecord) => {
    let totalMs = 0;
    record.breaks.forEach((b) => {
      const start = new Date(b.start);
      const end = b.end ? new Date(b.end) : new Date();
      totalMs += end.getTime() - start.getTime();
    });
    const mins = Math.floor(totalMs / (1000 * 60));
    return {
      count: record.breaks.length,
      minutes: mins,
    };
  };

  // Export to CSV
  const handleExportCSV = () => {
    if (filteredRecords.length === 0) return;

    const headers = [
      "Date",
      "Employee ID",
      "Employee Name",
      "Department",
      "Role",
      "Clock In",
      "Clock Out",
      "Total Breaks (Mins)",
      "Total Hours",
      "Hourly Rate ($)",
      "Total Cost ($)",
      "Shift notes"
    ];

    const rows = filteredRecords.map((r) => {
      const emp = employees.find((e) => e.id === r.employee_id);
      const breakInfo = getBreakSummary(r);
      const rate = emp ? emp.hourly_rate : 30;
      const cost = ((r.total_hours || 0) * rate).toFixed(2);
      
      return [
        r.clock_out ? new Date(r.clock_out).toLocaleDateString() : "",
        r.employee_id,
        emp ? emp.name : "Unknown",
        emp ? emp.department : "",
        emp ? emp.role : "",
        r.clock_in ? new Date(r.clock_in).toISOString() : "",
        r.clock_out ? new Date(r.clock_out).toISOString() : "",
        breakInfo.minutes,
        r.total_hours || 0,
        rate,
        cost,
        (r.notes || "").replace(/,/g, " ") // avoid breaking CSV structure
      ];
    });

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
      
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `payroll_report_${dateRange}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-8" id="reports-container">
      {/* Search & Filter Station */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6" id="reports-filters-station">
        <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2">
          <FileText className="w-5 h-5 text-indigo-500" />
          Filter Generation Suite
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {/* Employee dropdown */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />
              Employee Filter
            </label>
            <div className="relative">
              <select
                value={filterEmployeeId}
                onChange={(e) => setFilterEmployeeId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-2.5 px-3 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-indigo-500 outline-none cursor-pointer appearance-none"
              >
                <option value="all">-- All Employees --</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.department})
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

          {/* Date range presets */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              Pre-set Date Range
            </label>
            <div className="relative">
              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-2.5 px-3 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-indigo-500 outline-none cursor-pointer appearance-none"
              >
                <option value="this-week">This Week (from Mon)</option>
                <option value="this-month">This Month</option>
                <option value="last-month">Last Month</option>
                <option value="all-time">All Records</option>
                <option value="custom">Custom Range</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-slate-400">
                <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                  <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
                </svg>
              </div>
            </div>
          </div>

          {/* Custom Date Inputs */}
          {dateRange === "custom" && (
            <>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-2 px-3 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-2 px-3 rounded-xl text-sm font-semibold focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Stats Breakdown cards for reports */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6" id="reports-metrics-grid">
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex items-center justify-between hover:shadow-md transition-all">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Hours Logged</span>
            <div className="text-2xl font-mono font-bold text-indigo-600">{totalHours.toFixed(1)} hrs</div>
            <p className="text-[10px] text-slate-400 font-semibold">Accumulated shift duration</p>
          </div>
          <div className="w-10 h-10 bg-indigo-50 rounded-lg flex items-center justify-center text-indigo-600">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex items-center justify-between hover:shadow-md transition-all">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Total Payroll Cost</span>
            <div className="text-2xl font-mono font-bold text-emerald-600">${totalPayroll.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            <p className="text-[10px] text-slate-400 font-semibold">Based on active hourly rates</p>
          </div>
          <div className="w-10 h-10 bg-emerald-50 rounded-lg flex items-center justify-center text-emerald-600">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex items-center justify-between hover:shadow-md transition-all">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Total Completed Shifts</span>
            <div className="text-2xl font-mono font-bold text-slate-800">{completedShiftsCount} shifts</div>
            <p className="text-[10px] text-slate-400 font-semibold">Processed audit records</p>
          </div>
          <div className="w-10 h-10 bg-slate-50 rounded-lg flex items-center justify-center text-slate-600">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex items-center justify-between hover:shadow-md transition-all">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase tracking-widest text-slate-400">Average Shift duration</span>
            <div className="text-2xl font-mono font-bold text-slate-800">{avgShiftHours.toFixed(1)} hrs</div>
            <p className="text-[10px] text-slate-400 font-semibold">Per completed record</p>
          </div>
          <div className="w-10 h-10 bg-slate-50 rounded-lg flex items-center justify-center text-slate-600">
            <RefreshCw className="w-5 h-5 text-indigo-500" />
          </div>
        </div>
      </div>

      {/* Main Report Table & Export Control */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6" id="reports-table-view">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
          <div>
            <h3 className="text-lg font-bold text-slate-800">Shift Logs & Payroll Audits</h3>
            <p className="text-xs text-slate-400 font-medium">Verified shift details matching your chosen parameters</p>
          </div>

          {filteredRecords.length > 0 && (
            <button
              type="button"
              onClick={handleExportCSV}
              className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2 px-4 rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-sm shadow-emerald-600/10 active:scale-95 transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Export CSV Report
            </button>
          )}
        </div>

        {filteredRecords.length > 0 ? (
          <div className="overflow-x-auto" id="reports-table-container">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 text-xs font-bold uppercase tracking-wider">
                  <th className="pb-4">Date</th>
                  <th className="pb-4">Employee</th>
                  <th className="pb-4">Department</th>
                  <th className="pb-4">Clocked Interval</th>
                  <th className="pb-4">Breaks Taken</th>
                  <th className="pb-4">Shift notes</th>
                  <th className="pb-4">Hourly</th>
                  <th className="pb-4">Hours</th>
                  <th className="pb-4 text-right">Payroll Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 text-xs sm:text-sm font-semibold">
                {filteredRecords.map((record) => {
                  const emp = employees.find((e) => e.id === record.employee_id);
                  const rate = emp ? emp.hourly_rate : 30;
                  const breakSum = getBreakSummary(record);
                  const totalCost = ((record.total_hours || 0) * rate);

                  if (!emp) return null;

                  return (
                    <tr key={record.id} className="text-slate-700 hover:bg-slate-50/30 transition-all">
                      <td className="py-4">
                        <span className="font-mono text-slate-600 text-xs bg-slate-50 border border-slate-100 px-2 py-1 rounded-md">
                          {record.clock_out ? new Date(record.clock_out).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "N/A"}
                        </span>
                      </td>
                      <td className="py-4 flex items-center gap-2.5">
                        <img 
                          src={emp.avatar_url || "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150"} 
                          alt={emp.name} 
                          className="w-8 h-8 rounded-full object-cover"
                        />
                        <div>
                          <span className="font-bold text-slate-800 block leading-tight">{emp.name}</span>
                          <span className="text-[10px] text-slate-400 font-semibold">{emp.role}</span>
                        </div>
                      </td>
                      <td className="py-4 text-xs text-slate-500">{emp.department}</td>
                      <td className="py-4 font-mono text-slate-500 text-xs">
                        {new Date(record.clock_in).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" })}
                        {" - "}
                        {record.clock_out ? new Date(record.clock_out).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }) : "N/A"}
                      </td>
                      <td className="py-4 text-xs">
                        {breakSum.count > 0 ? (
                          <span className="text-slate-600 font-medium">
                            {breakSum.count} break ({breakSum.minutes}m)
                          </span>
                        ) : (
                          <span className="text-slate-300 italic">No breaks</span>
                        )}
                      </td>
                      <td className="py-4 max-w-[180px] truncate text-slate-400 text-xs italic" title={record.notes}>
                        {record.notes || <span className="text-slate-200">No logs</span>}
                      </td>
                      <td className="py-4 font-mono text-xs text-slate-500">${rate.toFixed(2)}</td>
                      <td className="py-4 font-mono font-bold text-slate-800 text-xs">{record.total_hours?.toFixed(2)}h</td>
                      <td className="py-4 text-right font-mono font-bold text-emerald-600">${totalCost.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-12 text-slate-400 bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 flex flex-col items-center justify-center">
            <FileText className="w-10 h-10 text-slate-300 mb-3" />
            <p className="font-semibold text-slate-600">No shift records match the chosen filters</p>
            <p className="text-xs text-slate-400 mt-1">Try adjusting the pre-set date range or selecting all employees</p>
          </div>
        )}
      </div>
    </div>
  );
}
