import React from 'react';
import { ArrowLeft, Check, ChevronRight } from 'lucide-react';
import { MyScanPanelView, MyScanSettings } from './myScanTypes';

interface MyScanSettingsViewProps {
  mode: 'settings' | 'two_page_order';
  settings: MyScanSettings;
  onUpdateSettings: (patch: Partial<MyScanSettings>) => void;
  onNavigateView: (panel: MyScanPanelView) => void;
  onBack: () => void;
}

const TealSwitch: React.FC<{
  checked: boolean;
  onToggle: () => void;
  ariaLabel: string;
}> = ({ checked, onToggle, ariaLabel }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    onClick={(e) => {
      e.stopPropagation();
      onToggle();
    }}
    className={`relative inline-flex items-center w-[46px] h-[26px] rounded-full transition-colors shrink-0 cursor-pointer ${
      checked ? 'bg-[#24B5A3]' : 'bg-[#D1D5DB]'
    }`}
  >
    <span
      className={`inline-block w-[20px] h-[20px] rounded-full bg-white shadow transition-transform ${
        checked ? 'translate-x-[23px]' : 'translate-x-[3px]'
      }`}
    />
  </button>
);

export const MyScanSettingsView: React.FC<MyScanSettingsViewProps> = ({
  mode,
  settings,
  onUpdateSettings,
  onNavigateView,
  onBack,
}) => {
  const isDark = settings.darkMode;

  if (mode === 'two_page_order') {
    const isLeftFirst = settings.twoPageOrder === 'left_first';
    return (
      <div
        data-testid="my-scan-two-page-order-view"
        className={`flex flex-col w-full h-full min-h-[100dvh] ${
          isDark ? 'bg-[#121417] text-slate-100' : 'bg-white text-[#111827]'
        }`}
      >
        {/* Top Bar matching vFlat Screenshot */}
        <div
          className={`h-14 px-4 flex items-center gap-4 border-b shrink-0 ${
            isDark ? 'border-slate-800 bg-[#121417]' : 'border-slate-100 bg-white'
          }`}
        >
          <button
            type="button"
            onClick={() => onNavigateView('settings')}
            aria-label="Back to Settings"
            className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
              isDark ? 'hover:bg-slate-800 text-slate-100' : 'hover:bg-slate-100 text-slate-800'
            }`}
          >
            <ArrowLeft size={21} />
          </button>
          <h1 className="text-[18px] font-semibold tracking-tight">Two-page scan order</h1>
        </div>

        {/* Light Grey Open-Book Diagram Stage */}
        <div
          className={`py-11 flex flex-col items-center justify-center shrink-0 ${
            isDark ? 'bg-[#1B1F25]' : 'bg-[#EFEFEF]'
          }`}
        >
          {/* Direction Arrow */}
          <svg
            width="38"
            height="20"
            viewBox="0 0 38 20"
            fill="none"
            className="mb-3"
          >
            {isLeftFirst ? (
              <path
                d="M4 10H33M33 10L26 4M33 10L26 16"
                stroke="#9CA3AF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <path
                d="M34 10H5M5 10L12 4M5 10L12 16"
                stroke="#9CA3AF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>

          {/* Teal Open Book Outline SVG with Page Order 1 / 2 */}
          <svg width="164" height="114" viewBox="0 0 164 114" fill="none">
            <path
              d="M12 20C12 13 24 8 47 8C65 8 76 11 82 15C88 11 99 8 117 8C140 8 152 13 152 20V96C152 103 140 106 117 106C99 106 88 103 82 99C76 103 65 106 47 106C24 106 12 103 12 96V20Z"
              fill={isDark ? '#121417' : '#FFFFFF'}
              stroke="#24B5A3"
              strokeWidth="2.8"
            />
            <line
              x1="82"
              y1="15"
              x2="82"
              y2="99"
              stroke="#24B5A3"
              strokeWidth="2.2"
            />
            <text
              x="47"
              y="66"
              textAnchor="middle"
              fill="#24B5A3"
              fontSize="26"
              fontWeight="600"
              fontFamily="sans-serif"
            >
              {isLeftFirst ? '1' : '2'}
            </text>
            <text
              x="117"
              y="66"
              textAnchor="middle"
              fill="#24B5A3"
              fontSize="26"
              fontWeight="600"
              fontFamily="sans-serif"
            >
              {isLeftFirst ? '2' : '1'}
            </text>
          </svg>
        </div>

        {/* Left / Right Order Options */}
        <div className="flex-1 px-5 pt-4 space-y-1">
          {[
            { id: 'left_first' as const, label: 'Left page first' },
            { id: 'right_first' as const, label: 'Right page first' },
          ].map((opt) => {
            const selected = settings.twoPageOrder === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ twoPageOrder: opt.id })}
                className={`w-full min-h-[54px] flex items-center justify-between text-left text-[15px] font-medium cursor-pointer ${
                  isDark ? 'text-slate-100' : 'text-[#111827]'
                }`}
              >
                <span>{opt.label}</span>
                {selected && <Check size={19} className="text-[#24B5A3]" />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const cycleOrientation = () => {
    const order: MyScanSettings['scanOrientation'][] = ['portrait', 'landscape', 'auto'];
    const next = order[(order.indexOf(settings.scanOrientation) + 1) % order.length];
    onUpdateSettings({ scanOrientation: next });
  };

  const cycleResolution = () => {
    const order: MyScanSettings['scanResolution'][] = ['high', 'medium', 'standard'];
    const next = order[(order.indexOf(settings.scanResolution) + 1) % order.length];
    onUpdateSettings({ scanResolution: next });
  };

  const cycleTimer = () => {
    const order: MyScanSettings['customTimerSec'][] = [0, 3, 5, 10];
    const next = order[(order.indexOf(settings.customTimerSec) + 1) % order.length];
    onUpdateSettings({ customTimerSec: next });
  };

  const cycleLang = () => {
    const order: MyScanSettings['scannerLang'][] = ['en', 'ur', 'ps'];
    const next = order[(order.indexOf(settings.scannerLang) + 1) % order.length];
    onUpdateSettings({ scannerLang: next });
  };

  const dividerClass = isDark ? 'border-b-[6px] border-[#1B1F25]' : 'border-b-[6px] border-[#F3F4F6]';
  const mutedText = isDark ? 'text-slate-400' : 'text-[#6B7280]';

  return (
    <div
      data-testid="my-scan-settings-view"
      className={`flex flex-col w-full h-full min-h-[100dvh] overflow-y-auto ${
        isDark ? 'bg-[#121417] text-slate-100' : 'bg-white text-[#111827]'
      }`}
    >
      {/* Top Header matching vFlat Settings Screenshot */}
      <div
        className={`h-14 px-4 flex items-center gap-4 border-b shrink-0 sticky top-0 z-10 ${
          isDark ? 'border-slate-800 bg-[#121417]' : 'border-slate-100 bg-white'
        }`}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Camera"
          className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
            isDark ? 'hover:bg-slate-800 text-slate-100' : 'hover:bg-slate-100 text-slate-800'
          }`}
        >
          <ArrowLeft size={21} />
        </button>
        <h1 className="text-[18px] font-semibold tracking-tight">Settings</h1>
      </div>

      {/* Top Text Recognition Row matching vFlat Screenshot */}
      <div className={dividerClass}>
        <button
          type="button"
          onClick={() => onNavigateView('ocr_tts')}
          className="w-full px-5 py-4 flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none" className="shrink-0">
              <rect
                x="8"
                y="3"
                width="16"
                height="20"
                rx="2"
                transform="rotate(6 8 3)"
                fill={isDark ? '#1E293B' : '#E2E8F0'}
                stroke="#64748B"
                strokeWidth="1.2"
              />
              <path
                d="M5 9H17V12.5H13V24H9V12.5H5V9Z"
                fill="#4F79C6"
              />
            </svg>
            <span className="text-[15px] font-medium truncate">
              Text recognition &amp; TTS
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[14px] font-medium">Offline Ready</span>
            <ChevronRight size={17} className={mutedText} />
          </div>
        </button>
      </div>

      {/* Studio Quick Links Section */}
      <div className={`px-5 py-4 space-y-1 ${dividerClass}`}>
        <div className={`text-[12px] font-semibold pb-1 ${mutedText}`}>
          Studio tools
        </div>
        <button
          type="button"
          onClick={() => onNavigateView('book_erase')}
          className="w-full min-h-[46px] flex items-center justify-between text-[15px] font-medium cursor-pointer"
        >
          <span>Book spine &amp; finger eraser</span>
          <ChevronRight size={17} className={mutedText} />
        </button>
        <button
          type="button"
          onClick={() => onNavigateView('pdf_export')}
          className="w-full min-h-[46px] flex items-center justify-between text-[15px] font-medium cursor-pointer"
        >
          <span>PDF studio, merge &amp; export</span>
          <ChevronRight size={17} className={mutedText} />
        </button>
      </div>

      {/* Camera Settings Section matching exact vFlat items */}
      <div className={`px-5 py-4 space-y-2 ${dividerClass}`}>
        <div className={`text-[12px] font-semibold pb-1 ${mutedText}`}>
          Camera settings
        </div>

        <div className="min-h-[54px] flex items-center justify-between gap-3 py-1">
          <div className="min-w-0">
            <div className="text-[15px] font-medium">Save scans to gallery</div>
            <div className={`text-[12px] leading-snug mt-0.5 ${mutedText}`}>
              Automatically save scans to your device's gallery &amp; Office Files.
            </div>
          </div>
          <TealSwitch
            checked={settings.saveScansToGallery}
            onToggle={() =>
              onUpdateSettings({ saveScansToGallery: !settings.saveScansToGallery })
            }
            ariaLabel="Save scans to gallery"
          />
        </div>

        <div className="min-h-[48px] flex items-center justify-between gap-3">
          <span className="text-[15px] font-medium">Vibrate when scanning</span>
          <TealSwitch
            checked={settings.vibrateWhenScanning}
            onToggle={() =>
              onUpdateSettings({ vibrateWhenScanning: !settings.vibrateWhenScanning })
            }
            ariaLabel="Vibrate when scanning"
          />
        </div>

        <button
          type="button"
          onClick={cycleOrientation}
          className="w-full min-h-[48px] flex items-center justify-between text-[15px] cursor-pointer"
        >
          <span className="font-medium">Scan orientation</span>
          <span className={`text-[13.5px] font-medium capitalize ${mutedText}`}>
            {settings.scanOrientation}
          </span>
        </button>

        <button
          type="button"
          onClick={cycleResolution}
          className="w-full min-h-[48px] flex items-center justify-between text-[15px] cursor-pointer"
        >
          <span className="font-medium">Scan resolution</span>
          <span className={`text-[13.5px] font-medium capitalize ${mutedText}`}>
            {settings.scanResolution}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigateView('two_page_order')}
          className="w-full min-h-[48px] flex items-center justify-between text-[15px] cursor-pointer"
        >
          <span className="font-medium">Two-page scan order</span>
          <span className={`text-[13.5px] font-medium ${mutedText}`}>
            {settings.twoPageOrder === 'right_first' ? 'Right page first' : 'Left page first'}
          </span>
        </button>

        <button
          type="button"
          onClick={cycleTimer}
          className="w-full min-h-[48px] flex items-center justify-between text-[15px] cursor-pointer"
        >
          <span className="font-medium">Custom timer</span>
          <span className={`text-[13.5px] font-medium ${mutedText}`}>
            {settings.customTimerSec === 0 ? 'Off' : `${settings.customTimerSec}s`}
          </span>
        </button>
      </div>

      {/* App Settings Section matching vFlat Screenshot */}
      <div className="px-5 py-4 space-y-2">
        <div className={`text-[12px] font-semibold pb-1 ${mutedText}`}>
          App settings
        </div>

        <button
          type="button"
          onClick={() => onUpdateSettings({ darkMode: !settings.darkMode })}
          className="w-full min-h-[48px] flex items-center justify-between text-[15px] cursor-pointer"
        >
          <span className="font-medium">Dark mode</span>
          <span className={`text-[13.5px] font-medium ${mutedText}`}>
            {settings.darkMode ? 'On' : 'Off'}
          </span>
        </button>

        <button
          type="button"
          onClick={cycleLang}
          className="w-full min-h-[48px] flex items-center justify-between text-[15px] cursor-pointer"
        >
          <span className="font-medium">Language</span>
          <div className="flex items-center gap-1.5">
            <span className={`text-[13.5px] font-medium ${mutedText}`}>
              {settings.scannerLang === 'ur'
                ? 'اردو'
                : settings.scannerLang === 'ps'
                ? 'پښتو'
                : 'English'}
            </span>
            <ChevronRight size={17} className={mutedText} />
          </div>
        </button>
      </div>
    </div>
  );
};
