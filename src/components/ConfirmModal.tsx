import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  modalTitle: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'warning' | 'info';
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  modalTitle,
  message,
  onConfirm,
  onCancel,
  confirmText = '确认删除',
  cancelText = '取消',
  type = 'danger'
}) => {
  if (!isOpen) return null;

  const typeStyles = {
    danger: {
      iconBg: 'bg-red-50 text-red-600 border-red-100',
      btnBg: 'bg-red-600 hover:bg-red-700 focus:ring-red-500',
    },
    warning: {
      iconBg: 'bg-amber-50 text-amber-600 border-amber-100',
      btnBg: 'bg-amber-600 hover:bg-amber-700 focus:ring-amber-500',
    },
    info: {
      iconBg: 'bg-blue-50 text-blue-600 border-blue-100',
      btnBg: 'bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-500',
    }
  };

  const styles = typeStyles[type];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true">
      {/* Backdrop overlay */}
      <div 
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity" 
        onClick={onCancel}
      ></div>

      {/* Modal Content Card */}
      <div className="relative bg-white rounded-xl text-left overflow-hidden shadow-xl border border-slate-150 w-full max-w-md z-10 p-5 sm:p-6 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-start gap-4">
          <div className={`shrink-0 flex items-center justify-center h-10 w-10 rounded-full border ${styles.iconBg}`}>
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="space-y-2 flex-1">
            <h3 className="text-base font-bold text-slate-900 leading-6">
              {modalTitle}
            </h3>
            <p className="text-sm text-slate-500 leading-relaxed whitespace-pre-wrap">
              {message}
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse sm:flex-row justify-end gap-2.5">
          <button
            type="button"
            className="w-full sm:w-auto px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            onClick={onCancel}
          >
            {cancelText}
          </button>
          <button
            type="button"
            className={`w-full sm:w-auto px-4 py-2 text-xs font-semibold rounded-lg text-white transition-colors cursor-pointer ${styles.btnBg}`}
            onClick={onConfirm}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};
