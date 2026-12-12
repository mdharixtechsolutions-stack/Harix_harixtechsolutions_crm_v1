import React from 'react';

export const DeviceIllustrations = () => {
  return (
    <div className="relative w-full py-4 flex items-center justify-center lg:justify-start perspective-1200">
      <div className="relative flex items-end space-x-3 sm:space-x-6 transform-gpu rotate-y-[-6deg] rotate-x-[4deg]">
        
        {/* 1. 3D Laptop Mockup */}
        <div className="relative group flex-shrink-0">
          <div className="w-68 sm:w-76 h-40 sm:h-44 bg-slate-900 border-[3px] border-slate-700/80 rounded-2xl shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] p-2 relative overflow-hidden flex flex-col backdrop-blur-2xl">
            <div className="absolute inset-0 bg-gradient-to-tr from-blue-600/20 via-transparent to-amber-500/15 pointer-events-none" />
            
            <div className="relative z-10 flex items-center justify-between pb-1.5 border-b border-white/10 text-[9px] text-blue-200 font-mono">
              <span className="flex items-center space-x-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-bold text-white">Harix ERP Console</span>
              </span>
              <span className="text-amber-300 font-bold">Live 360°</span>
            </div>

            <div className="relative z-10 flex-1 grid grid-cols-3 gap-1.5 pt-2">
              <div className="bg-gradient-to-br from-blue-900/80 to-slate-900 border border-blue-500/30 rounded-xl p-1.5 flex flex-col justify-between">
                <div className="text-[8px] text-slate-300">Active Leads</div>
                <div className="text-xs font-black text-white">2,480</div>
                <div className="text-[7px] text-emerald-400 font-semibold">+18.4%</div>
              </div>
              <div className="bg-gradient-to-br from-emerald-900/60 to-slate-900 border border-emerald-500/30 rounded-xl p-1.5 flex flex-col justify-between">
                <div className="text-[8px] text-slate-300">Revenue</div>
                <div className="text-xs font-black text-emerald-400">₹84.2L</div>
                <div className="text-[7px] text-emerald-300 font-semibold">Synced</div>
              </div>
              <div className="bg-gradient-to-br from-amber-900/60 to-slate-900 border border-amber-500/30 rounded-xl p-1.5 flex flex-col justify-between">
                <div className="text-[8px] text-slate-300">SLA Met</div>
                <div className="text-xs font-black text-amber-400">99.2%</div>
                <div className="text-[7px] text-amber-300 font-semibold">Optimal</div>
              </div>
            </div>

            <div className="relative z-10 mt-1.5 h-7 bg-slate-950/70 border border-white/10 rounded-lg px-2 flex items-center justify-between text-[8px] text-slate-300">
              <span>AI Pipeline Automation Active</span>
              <span className="text-emerald-400 font-bold">Secure VPC</span>
            </div>
          </div>

          {/* Laptop Base */}
          <div className="w-76 sm:w-84 h-3.5 bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 rounded-b-xl mx-auto shadow-[0_20px_40px_rgba(0,0,0,0.9)] relative -mt-0.5 flex items-center justify-center border-t border-slate-600">
            <div className="w-14 h-1 bg-slate-500 rounded-full" />
          </div>
        </div>

        {/* 2. 3D Tablet Mockup */}
        <div className="hidden sm:flex flex-col flex-shrink-0 transform translate-y-1">
          <div className="w-32 sm:w-36 h-48 sm:h-52 bg-slate-900 border-[3px] border-slate-700/80 rounded-3xl shadow-[0_20px_40px_rgba(0,0,0,0.7)] p-2 relative overflow-hidden flex flex-col backdrop-blur-2xl">
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-950/90 to-blue-950/90 pointer-events-none" />
            <div className="absolute top-1 left-1/2 -translate-x-1/2 w-8 h-1 bg-slate-700 rounded-full" />
            
            <div className="relative z-10 text-[9px] font-bold text-white mb-1.5 pt-1 text-center">
              CRM Pipeline
            </div>
            
            <div className="relative z-10 space-y-1 flex-1">
              <div className="bg-white/10 border border-white/15 rounded-lg p-1 text-[8px] text-blue-200">
                <div className="font-bold text-white">Inquiries: 54</div>
              </div>
              <div className="bg-white/10 border border-white/15 rounded-lg p-1 text-[8px] text-amber-200">
                <div className="font-bold text-white">Quotes: 22</div>
              </div>
              <div className="bg-white/10 border border-white/15 rounded-lg p-1 text-[8px] text-emerald-200">
                <div className="font-bold text-white">Clients: 16</div>
              </div>
            </div>
          </div>
        </div>

        {/* 3. 3D Mobile Phone Mockup */}
        <div className="hidden lg:flex flex-col flex-shrink-0 transform translate-y-4">
          <div className="w-20 h-40 bg-slate-900 border-[3px] border-slate-700/80 rounded-2xl shadow-[0_20px_40px_rgba(0,0,0,0.7)] p-1.5 relative overflow-hidden flex flex-col backdrop-blur-2xl">
            <div className="absolute inset-0 bg-gradient-to-br from-blue-950/95 to-slate-950/95 pointer-events-none" />
            <div className="absolute top-1 left-1/2 -translate-x-1/2 w-6 h-1 bg-slate-700 rounded-full" />
            
            <div className="relative z-10 mt-1.5 text-[8px] font-extrabold text-center text-amber-400">
              GPS Telemetry
            </div>

            <div className="relative z-10 mt-1.5 bg-white/10 border border-white/15 rounded-lg p-1 text-center">
              <div className="text-[7px] text-slate-300">Check-In</div>
              <div className="text-[8px] font-bold text-emerald-400">Verified ✓</div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};

export default DeviceIllustrations;
