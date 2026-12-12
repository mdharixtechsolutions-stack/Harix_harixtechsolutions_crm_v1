import React, { useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { CheckCircle2, AlertCircle, Info, X, ArrowRight } from 'lucide-react';

export const ToastNotification = () => {
  const { toast, hideToast } = useApp();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      hideToast();
    }, toast.duration || 5000);
    return () => clearTimeout(timer);
  }, [toast, hideToast]);

  if (!toast) return null;

  const isSuccess = toast.type === 'success' || !toast.type;
  const isError = toast.type === 'error';

  return (
    <div className="fixed bottom-6 right-6 z-50 max-w-md w-full animate-in slide-in-from-bottom-5 duration-300 pointer-events-auto">
      <div className={`p-4 rounded-2xl shadow-2xl border backdrop-blur-md flex items-start space-x-3 ${
        isSuccess 
          ? 'bg-slate-900/95 border-emerald-500/50 text-white shadow-emerald-950/40' 
          : isError
          ? 'bg-slate-900/95 border-rose-500/50 text-white shadow-rose-950/40'
          : 'bg-slate-900/95 border-blue-500/50 text-white shadow-blue-950/40'
      }`}>
        <div className="flex-shrink-0 mt-0.5">
          {isSuccess && (
            <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          )}
          {isError && (
            <div className="w-8 h-8 rounded-xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-rose-400">
              <AlertCircle className="w-5 h-5" />
            </div>
          )}
          {!isSuccess && !isError && (
            <div className="w-8 h-8 rounded-xl bg-blue-500/20 border border-blue-400/40 flex items-center justify-center text-blue-400">
              <Info className="w-5 h-5" />
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0 pr-2">
          {toast.title && (
            <h4 className="font-bold text-sm text-white tracking-tight flex items-center space-x-1.5">
              <span>{toast.title}</span>
            </h4>
          )}
          <p className="text-xs text-slate-300 mt-0.5 leading-relaxed break-words">
            {toast.message}
          </p>

          {toast.action && (
            <button
              onClick={() => {
                if (toast.action.onClick) toast.action.onClick();
                hideToast();
              }}
              className="mt-2.5 inline-flex items-center space-x-1 text-xs font-bold text-emerald-400 hover:text-emerald-300 bg-emerald-950/60 hover:bg-emerald-900/80 px-2.5 py-1 rounded-lg border border-emerald-500/30 transition"
            >
              <span>{toast.action.label || 'View Record'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          onClick={hideToast}
          className="text-slate-400 hover:text-white p-1 hover:bg-white/10 rounded-lg transition"
          title="Dismiss"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
