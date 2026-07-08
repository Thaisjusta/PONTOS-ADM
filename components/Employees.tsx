"use client";

import React, { useState } from "react";
import { 
  Users, 
  UserPlus, 
  Edit, 
  Trash2, 
  Search, 
  Plus, 
  Check, 
  X, 
  Mail, 
  Briefcase, 
  DollarSign, 
  Layers,
  Image as ImageIcon
} from "lucide-react";
import { Employee } from "../lib/supabase";

interface EmployeesProps {
  employees: Employee[];
  onAddEmployee: (employee: Employee) => Promise<Employee>;
  onUpdateEmployee: (employee: Employee) => Promise<Employee>;
  onDeleteEmployee: (id: string) => Promise<boolean>;
}

export default function Employees({
  employees,
  onAddEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
}: EmployeesProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);

  // Form State
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [department, setDepartment] = useState("Engineering");
  const [hourlyRate, setHourlyRate] = useState(30);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [status, setStatus] = useState<"Active" | "Inactive">("Active");

  const [formError, setFormError] = useState("");

  const departments = [
    "Engineering",
    "Design",
    "Marketing",
    "Product",
    "Operations",
    "Sales",
    "Finance",
    "HR"
  ];

  const handleOpenAdd = () => {
    setEditingEmployee(null);
    setName("");
    setEmail("");
    setRole("");
    setDepartment("Engineering");
    setHourlyRate(30);
    setAvatarUrl("");
    setStatus("Active");
    setFormError("");
    setIsEditing(true);
  };

  const handleOpenEdit = (emp: Employee) => {
    setEditingEmployee(emp);
    setName(emp.name);
    setEmail(emp.email);
    setRole(emp.role);
    setDepartment(emp.department);
    setHourlyRate(emp.hourly_rate);
    setAvatarUrl(emp.avatar_url || "");
    setStatus(emp.status);
    setFormError("");
    setIsEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setFormError("Name is required");
    if (!email.trim() || !email.includes("@")) return setFormError("Valid email is required");
    if (!role.trim()) return setFormError("Role is required");
    if (hourlyRate <= 0) return setFormError("Hourly rate must be greater than zero");

    const finalAvatar = avatarUrl.trim() || `https://images.unsplash.com/photo-${getAvatarSeed(name)}?w=150`;

    if (editingEmployee) {
      const updated: Employee = {
        ...editingEmployee,
        name,
        email,
        role,
        department,
        hourly_rate: Number(hourlyRate),
        avatar_url: finalAvatar,
        status,
      };
      await onUpdateEmployee(updated);
    } else {
      const added: Employee = {
        id: "emp-" + Date.now(),
        name,
        email,
        role,
        department,
        hourly_rate: Number(hourlyRate),
        avatar_url: finalAvatar,
        status,
        created_at: new Date().toISOString(),
      };
      await onAddEmployee(added);
    }
    setIsEditing(false);
  };

  const getAvatarSeed = (empName: string) => {
    const sum = empName.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const seeds = [
      "1494790108377-be9c29b29330", // Female 1
      "1507003211169-0a1dd7228f2d", // Male 1
      "1573496359142-b8d87734a5a2", // Female 2
      "1500648767791-00dcc994a43e", // Male 2
      "1438761681033-6461ffad8d80", // Female 3
      "1472099645785-5658abf4ff4e", // Male 3
    ];
    return seeds[sum % seeds.length];
  };

  const filteredEmployees = employees.filter((emp) => {
    const search = searchTerm.toLowerCase();
    return (
      emp.name.toLowerCase().includes(search) ||
      emp.email.toLowerCase().includes(search) ||
      emp.role.toLowerCase().includes(search) ||
      emp.department.toLowerCase().includes(search)
    );
  });

  return (
    <div className="space-y-6" id="employees-container">
      {/* Top Header Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-100" id="employees-header-controls">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search employee profiles by name, email, role or department..."
            className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-2.5 pl-11 pr-4 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all placeholder-slate-400"
          />
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="bg-indigo-600 hover:bg-indigo-500 text-white font-semibold py-2.5 px-5 rounded-xl text-sm flex items-center justify-center gap-2 shadow-sm shadow-indigo-600/10 active:scale-95 transition-all cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          Add Employee
        </button>
      </div>

      {isEditing ? (
        /* Create/Edit Modal overlay lookalike */
        <div className="bg-white rounded-2xl border border-indigo-100 shadow-md p-8 animate-fadeIn" id="employee-edit-form">
          <div className="flex justify-between items-center mb-6 pb-4 border-b border-slate-100">
            <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <Users className="w-5 h-5 text-indigo-500" />
              {editingEmployee ? "Edit Employee Profile" : "Create New Employee Profile"}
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
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              {formError}
            </div>
          )}

          <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. John Doe"
                className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-3 px-4 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Corporate Email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="e.g. john.doe@company.com"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-3 pl-10 pr-4 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Job Title / Role</label>
              <div className="relative">
                <Briefcase className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="e.g. Backend Developer"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-3 pl-10 pr-4 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Department</label>
              <div className="relative">
                <Layers className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-3 pl-10 pr-10 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all appearance-none cursor-pointer"
                >
                  {departments.map((dept) => (
                    <option key={dept} value={dept}>{dept}</option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-slate-400">
                  <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                    <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/>
                  </svg>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Hourly Rate (USD)</label>
              <div className="relative">
                <DollarSign className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input
                  type="number"
                  value={hourlyRate}
                  onChange={(e) => setHourlyRate(Number(e.target.value))}
                  placeholder="30"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-3 pl-10 pr-4 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Custom Profile Image URL (Optional)</label>
              <div className="relative">
                <ImageIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input
                  type="text"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="Unsplash image URL or leave empty to auto-generate"
                  className="w-full bg-slate-50 border border-slate-200 text-slate-700 py-3 pl-10 pr-4 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Corporate Status</label>
              <div className="flex gap-4">
                <label className="flex-1 flex items-center justify-center border border-slate-200 bg-slate-50 p-3 rounded-xl cursor-pointer hover:bg-slate-100 transition-all font-semibold text-sm">
                  <input
                    type="radio"
                    name="status"
                    checked={status === "Active"}
                    onChange={() => setStatus("Active")}
                    className="mr-2 accent-indigo-600"
                  />
                  Active
                </label>
                <label className="flex-1 flex items-center justify-center border border-slate-200 bg-slate-50 p-3 rounded-xl cursor-pointer hover:bg-slate-100 transition-all font-semibold text-sm">
                  <input
                    type="radio"
                    name="status"
                    checked={status === "Inactive"}
                    onChange={() => setStatus("Inactive")}
                    className="mr-2 accent-indigo-600"
                  />
                  Inactive
                </label>
              </div>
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
                Save Profile
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Grid of Profiles */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6" id="employees-grid">
        {filteredEmployees.map((emp) => (
          <div 
            key={emp.id} 
            className={`bg-white rounded-2xl p-6 shadow-sm border transition-all flex flex-col justify-between ${
              emp.status === "Inactive" ? "border-slate-100 bg-slate-50/50 opacity-80" : "border-slate-100 hover:shadow-md hover:border-indigo-100"
            }`}
          >
            <div>
              {/* Header section */}
              <div className="flex justify-between items-start gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <img 
                    src={emp.avatar_url || `https://images.unsplash.com/photo-${getAvatarSeed(emp.name)}?w=150`} 
                    alt={emp.name} 
                    className="w-14 h-14 rounded-full object-cover ring-2 ring-indigo-50"
                  />
                  <div>
                    <h4 className="font-bold text-slate-800 text-lg leading-tight">{emp.name}</h4>
                    <p className="text-xs text-indigo-600 font-semibold mt-0.5">{emp.role}</p>
                  </div>
                </div>

                <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  emp.status === "Active" 
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-100" 
                    : "bg-slate-100 text-slate-500 border border-slate-200"
                }`}>
                  {emp.status}
                </span>
              </div>

              {/* Stats / Info */}
              <div className="bg-slate-50/50 rounded-xl p-3.5 border border-slate-100 text-xs font-medium space-y-2 mt-4 text-slate-600">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 font-semibold uppercase tracking-wider">Email</span>
                  <span className="text-slate-800 font-mono truncate max-w-[180px]">{emp.email}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 font-semibold uppercase tracking-wider">Department</span>
                  <span className="text-slate-800">{emp.department}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 font-semibold uppercase tracking-wider">Hourly Rate</span>
                  <span className="text-slate-800 font-mono font-bold text-sm text-emerald-600">${emp.hourly_rate.toFixed(2)}/hr</span>
                </div>
              </div>
            </div>

            {/* Actions Footer */}
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleOpenEdit(emp)}
                className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-slate-50 rounded-lg transition-all"
                title="Edit Employee profile"
              >
                <Edit className="w-4.5 h-4.5" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (confirm(`Are you sure you want to delete ${emp.name}?`)) {
                    await onDeleteEmployee(emp.id);
                  }
                }}
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-slate-50 rounded-lg transition-all"
                title="Delete profile"
              >
                <Trash2 className="w-4.5 h-4.5" />
              </button>
            </div>
          </div>
        ))}

        {filteredEmployees.length === 0 && (
          <div className="col-span-full py-16 text-center text-slate-400 bg-white rounded-2xl border border-dashed border-slate-200 flex flex-col items-center justify-center">
            <Users className="w-12 h-12 text-slate-300 mb-3" />
            <p className="font-semibold text-slate-600">No employee profiles matched your search</p>
            <p className="text-sm text-slate-400 mt-1">Try resetting filters or adding a new employee profile</p>
          </div>
        )}
      </div>
    </div>
  );
}
