import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingSpinnerProps {
  label?: string;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({ label = 'Loading...' }) => (
  <div className="flex flex-col items-center justify-center py-16 text-slate-300" role="status">
    <Loader2 className="h-9 w-9 animate-spin text-violet-400" aria-hidden="true" />
    <p className="mt-3 text-sm font-medium tracking-wide text-slate-400">{label}</p>
  </div>
);
