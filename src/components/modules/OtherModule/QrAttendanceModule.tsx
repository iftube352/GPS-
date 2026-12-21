import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useModuleBottomActions } from '../../common/GlobalBottomActionBar';
import { QrScannerSubmodule } from './QrScannerSubmodule';

interface QrAttendanceModuleProps {
  onBack: () => void;
  lang: 'en' | 'ur';
}

export const QrAttendanceModule: React.FC<QrAttendanceModuleProps> = ({
  onBack,
  lang,
}) => {
  useModuleBottomActions(
    'qr_attendance',
    [
      {
        id: 'back',
        label: 'Back',
        labelUr: 'واپس',
        icon: <ArrowLeft size={15} />,
        variant: 'neutral',
        onClick: onBack,
      },
    ],
    [lang]
  );

  return (
    <div className="relative min-h-full flex flex-col bg-transparent text-slate-900 dark:text-slate-100">
      <div className="flex-1 overflow-y-auto">
        <QrScannerSubmodule onBack={onBack} lang={lang} />
      </div>
    </div>
  );
};
