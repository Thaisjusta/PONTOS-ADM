'use client';

import React from 'react';
import { LayoutDashboard, Users, CalendarDays, FileSpreadsheet, History, LogOut, ShieldCheck } from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
}

export default function Sidebar({ currentTab, setCurrentTab }: SidebarProps) {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'employees', label: 'Funcionários', icon: Users },
    { id: 'records', label: 'Registro Manual', icon: CalendarDays },
    { id: 'reports', label: 'Relatórios', icon: FileSpreadsheet },
    { id: 'history', label: 'Histórico', icon: History },
  ];

  return (
    <aside className="w-64 bg-white border-r border-slate-200 flex flex-col h-full shrink-0 select-none">
      {/* Brand Header */}
      <div className="p-6 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-indigo-600 rounded-xl flex items-center justify-center shadow-md shadow-indigo-100">
            <span className="font-extrabold text-white text-lg tracking-wider">P</span>
          </div>
          <div>
            <span className="font-bold text-lg tracking-tight text-indigo-950 block leading-tight">PONTOS ADM</span>
            <span className="text-[10px] text-indigo-500 font-semibold tracking-widest uppercase">Admin Panel</span>
          </div>
        </div>
      </div>
      
      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1.5 overflow-y-auto">
        {menuItems.map((item) => {
          const IconComponent = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setCurrentTab(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl font-medium text-sm transition-all duration-200 cursor-pointer ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-100 translate-x-1'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <IconComponent className={`w-5 h-5 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Admin Indicator */}
      <div className="p-4 mt-auto border-t border-slate-100">
        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
          <div className="flex items-center gap-2 mb-2.5">
            <div className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse"></div>
            <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 inline" /> Conectado
            </span>
          </div>
          <p className="text-xs text-slate-700 font-bold truncate">Administrador Geral</p>
          <p className="text-[10px] text-slate-400 truncate">admin@pontosadm.com.br</p>
        </div>
      </div>
    </aside>
  );
}
