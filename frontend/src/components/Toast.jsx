import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export const Toast = ({ type = 'info', message, onClose }) => {
  if (!message) return null;

  const isSuccess = type === 'success';
  const isError = type === 'error' || type === 'danger';
  const isWarning = type === 'warning';

  let bgColor = 'bg-slate-900 text-white';
  let Icon = Info;

  if (isSuccess) {
    bgColor = 'bg-emerald-600 text-white';
    Icon = CheckCircle2;
  } else if (isError) {
    bgColor = 'bg-rose-600 text-white';
    Icon = AlertCircle;
  } else if (isWarning) {
    bgColor = 'bg-amber-600 text-white';
    Icon = AlertCircle;
  }

  return (
    <div className="fixed bottom-6 right-6 z-50 max-w-md animate-fade-in">
      <div className={`flex items-center gap-3 px-5 py-4 rounded-xl shadow-2xl ${bgColor}`}>
        <Icon className="w-5 h-5 flex-shrink-0" />
        <div className="text-sm font-medium pr-2">{message}</div>
        {onClose && (
          <button
            onClick={onClose}
            className="ml-auto p-1 rounded-lg hover:bg-black/20 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};

export default Toast;
