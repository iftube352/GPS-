import React, { useState } from 'react';
import { AlertCircle, ExternalLink, WifiOff, X } from 'lucide-react';

export interface EducationPortalItem {
  id: 'iemis' | 'hris' | 'sba_portal' | 'kpesed';
  label: string;
  labelUr: string;
  url: string;
  /** Pixel-exact horizontal crop offset (%) inside NEWBUTTON1_7c9d20f4.png (7445x1321, each tile 1719x853) */
  cropLeft: string;
  fallbackAccent: string;
}

const PORTAL_SPRITE_SRC = '/assets/aistudio/NEWBUTTON1_7c9d20f4.png';

/**
 * Exact 1-to-4 order matching NEWBUTTON1_7c9d20f4.png and PROMPT 05 URL mapping.
 * URLs are stored verbatim without modification or redirection.
 */
export const EDUCATION_PORTALS: readonly EducationPortalItem[] = [
  {
    id: 'iemis',
    label: 'SCHOOLS (iEMIS)',
    labelUr: 'اسکولز (iEMIS)',
    url: 'https://iemis.kpese.gov.pk/ords/r/emis/human-resource-management-information-system-hrmis/login',
    cropLeft: '-1.8615%',
    fallbackAccent: '#046C4E',
  },
  {
    id: 'hris',
    label: 'HUMAN RESOURCES (HRIS)',
    labelUr: 'ہیومن ریسورسز (HRIS)',
    url: 'https://kpese.gov.pk/hris',
    cropLeft: '-111.1693%',
    fallbackAccent: '#065F46',
  },
  {
    id: 'sba_portal',
    label: 'SBA Portal',
    labelUr: 'ایس بی اے پورٹل',
    url: 'http://175.107.59.138',
    cropLeft: '-220.4770%',
    fallbackAccent: '#1E3A8A',
  },
  {
    id: 'kpesed',
    label: 'KPESED',
    labelUr: 'کے پی ای ایس ای ڈی',
    url: 'https://kpese.gov.pk/',
    cropLeft: '-329.4357%',
    fallbackAccent: '#0B6B3A',
  },
] as const;

interface PortalNotice {
  type: 'offline' | 'no_browser' | 'error';
  portalLabel: string;
  url: string;
}

interface EducationPortalButtonsProps {
  lang: 'en' | 'ur';
}

export const EducationPortalButtons: React.FC<EducationPortalButtonsProps> = ({ lang }) => {
  const [imageFailed, setImageFailed] = useState(false);
  const [notice, setNotice] = useState<PortalNotice | null>(null);

  const handleOpenPortal = (portal: EducationPortalItem) => {
    setNotice(null);

    // 1. Prefer native Android ACTION_VIEW via AndroidBridge (opens external browser & preserves app session)
    const bridge = (
      window as unknown as {
        AndroidBridge?: { openExternalUrl?: (url: string) => string };
      }
    ).AndroidBridge;
    const nativeOpener = bridge?.openExternalUrl;
    if (typeof nativeOpener === 'function') {
      try {
        const result = nativeOpener(portal.url);
        if (result === 'NO_INTERNET') {
          setNotice({ type: 'offline', portalLabel: portal.label, url: portal.url });
          return;
        }
        if (result === 'NO_BROWSER') {
          setNotice({ type: 'no_browser', portalLabel: portal.label, url: portal.url });
          return;
        }
        if (result === 'OK') {
          return;
        }
        setNotice({ type: 'error', portalLabel: portal.label, url: portal.url });
        return;
      } catch {
        setNotice({ type: 'error', portalLabel: portal.label, url: portal.url });
        return;
      }
    }

    // 2. Check offline state before attempting external launch in web runtime
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setNotice({ type: 'offline', portalLabel: portal.label, url: portal.url });
      return;
    }

    // 3. Open exact URL in external browser tab using an anchor element (preserves current screen & session without window.open)
    try {
      const link = document.createElement('a');
      link.href = portal.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      setNotice({ type: 'no_browser', portalLabel: portal.label, url: portal.url });
    }
  };

  return (
    <section
      aria-label={lang === 'ur' ? 'ایجوکیشن پورٹل لنکس' : 'Education Portal Links'}
      data-testid="education-portal-buttons"
      className="relative z-10 w-full space-y-1.5"
    >
      {/* Inline error notice for offline or unavailable external browser */}
      {notice && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950 shadow-xs"
        >
          {notice.type === 'offline' ? (
            <WifiOff size={15} className="mt-0.5 shrink-0 text-amber-700" />
          ) : (
            <AlertCircle size={15} className="mt-0.5 shrink-0 text-rose-700" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-bold leading-snug">
              {notice.type === 'offline'
                ? lang === 'ur'
                  ? `انٹرنیٹ کنکشن دستیاب نہیں ہے۔ براہِ کرم ${notice.portalLabel} کھولنے کے لیے انٹرنیٹ چیک کریں۔`
                  : `No internet connection detected. Connect to the internet to open ${notice.portalLabel}.`
                : notice.type === 'no_browser'
                ? lang === 'ur'
                  ? `کوئی بیرونی براؤزر ایپ نہیں ملی۔ براہِ کرم موبائل میں کروم یا کوئی براؤزر انسٹال کریں۔`
                  : `No external web browser was found on this device to open ${notice.portalLabel}.`
                : lang === 'ur'
                ? `${notice.portalLabel} بیرونی براؤزر میں کھولنے میں دشواری پیش آئی۔`
                : `Unable to launch ${notice.portalLabel} in an external browser.`}
            </p>
            <p className="mt-0.5 truncate text-[10px] font-medium text-amber-800/90" dir="ltr">
              {notice.url}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label={lang === 'ur' ? 'بند کریں' : 'Dismiss'}
            className="shrink-0 rounded-md p-0.5 text-amber-800 hover:bg-amber-200/60"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Single horizontal 4-button row directly below banner & above module cards matching reference image */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5 items-center w-full">
        {EDUCATION_PORTALS.map((portal) => (
          <button
            key={portal.id}
            type="button"
            onClick={() => handleOpenPortal(portal)}
            aria-label={`${portal.label} — ${lang === 'ur' ? 'بیرونی براؤزر میں کھولیں' : 'Open in external browser'}`}
            title={`${portal.label} (${portal.url})`}
            data-testid={`portal-btn-${portal.id}`}
            data-portal-url={portal.url}
            className="group relative w-full min-h-[44px] aspect-[1719/853] overflow-hidden rounded-[12px] sm:rounded-[16px] border border-slate-300/90 bg-white p-0 shadow-[0_2px_6px_rgba(15,23,42,0.08)] transition-transform duration-150 hover:scale-[1.02] active:scale-[0.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1"
          >
            {!imageFailed ? (
              <img
                src={PORTAL_SPRITE_SRC}
                alt={portal.label}
                referrerPolicy="no-referrer"
                draggable={false}
                onError={() => setImageFailed(true)}
                className="pointer-events-none select-none absolute max-w-none"
                style={{
                  width: '433.1006%',
                  height: '154.8652%',
                  top: '-28.7222%',
                  left: portal.cropLeft,
                }}
              />
            ) : (
              <div
                className="flex h-full w-full items-center justify-between gap-1 rounded-[12px] sm:rounded-[16px] border border-slate-200 bg-white px-2 py-1 text-left shadow-xs"
                style={{ borderColor: portal.fallbackAccent }}
              >
                <span
                  className="text-[9px] sm:text-xs font-black leading-tight line-clamp-2"
                  style={{ color: portal.fallbackAccent }}
                >
                  {portal.label}
                </span>
                <ExternalLink
                  size={12}
                  className="shrink-0"
                  style={{ color: portal.fallbackAccent }}
                />
              </div>
            )}
          </button>
        ))}
      </div>
    </section>
  );
};
