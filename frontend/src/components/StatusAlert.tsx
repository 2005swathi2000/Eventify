import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

interface StatusAlertProps {
  variant: 'error' | 'success';
  message: string;
}

export const StatusAlert: React.FC<StatusAlertProps> = ({ variant, message }) => {
  const isError = variant === 'error';
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm ${
        isError
          ? 'border-rose-500/40 bg-rose-500/10 text-rose-200'
          : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
      }`}
    >
      {isError ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
      )}
      <span>{message}</span>
    </div>
  );
};
