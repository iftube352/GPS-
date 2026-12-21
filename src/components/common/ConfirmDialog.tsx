import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal';
import { Language } from '../../types';
import { translations } from '../../i18n/translations';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  currentLang: Language;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel,
  danger = true,
  currentLang
}) => {
  const t = translations[currentLang];

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="sm">
      <div className="flex items-start gap-3.5">
        <div className={`p-2.5 rounded-xl shrink-0 ${danger ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600'}`}>
          <AlertTriangle className="w-5 h-5" />
        </div>
        <p className="text-sm text-slate-600 leading-relaxed pt-1">
          {message}
        </p>
      </div>

      <div className="gps-btn-row pt-4 border-t border-slate-100 mt-4">
        <button
          type="button"
          onClick={onClose}
          className="gps-btn bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300/80"
        >
          {cancelLabel || t.cancel}
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={`gps-btn text-white shadow-sm ${
            danger
              ? 'bg-rose-600 hover:bg-rose-500 active:bg-rose-700'
              : 'bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700'
          }`}
        >
          {confirmLabel || t.confirm}
        </button>
      </div>
    </Modal>
  );
};
