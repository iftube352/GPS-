import React, { useEffect, useState } from 'react';
import { Check, ExternalLink, Link2 } from 'lucide-react';
import { SchoolAboutData } from '../../types';
import { StorageService } from '../../services/storage';

export interface FourSocialLinkItem {
  id: 'facebook' | 'youtube' | 'whatsapp' | 'iemis';
  name: string;
  labelKey: 'facebookLabel' | 'youtubeLabel' | 'whatsappLabel' | 'iemisLabel';
  urlKey: 'facebookUrl' | 'youtubeUrl' | 'whatsappUrl' | 'iemisUrl';
  defaultLabel: string;
  defaultUrl: string;
  icon: string;
  color: string;
}

export const FOUR_REMAINING_LINKS: FourSocialLinkItem[] = [
  {
    id: 'facebook',
    name: 'Facebook',
    labelKey: 'facebookLabel',
    urlKey: 'facebookUrl',
    defaultLabel: 'GPS Chambai Kohat Official Facebook',
    defaultUrl: 'https://www.facebook.com/gpschambaikohat/',
    icon: '/assets/aistudio/facebook_b4556ed7.png',
    color: '#1877F2',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    labelKey: 'youtubeLabel',
    urlKey: 'youtubeUrl',
    defaultLabel: 'GPS Chambai Kohat YouTube Channel',
    defaultUrl: 'https://www.youtube.com/@GPSChambaiKohat',
    icon: '/assets/aistudio/yputube_d9e9a0fb.png',
    color: '#FF0000',
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    labelKey: 'whatsappLabel',
    urlKey: 'whatsappUrl',
    defaultLabel: 'WhatsApp Contact (+92 336 9053352)',
    defaultUrl: 'https://wa.me/923369053352',
    icon: '/assets/aistudio/whatsapp_236996ca.png',
    color: '#16A34A',
  },
  {
    id: 'iemis',
    name: 'iEMIS',
    labelKey: 'iemisLabel',
    urlKey: 'iemisUrl',
    defaultLabel: 'iEMIS KP E&SE Department HRMIS Portal',
    defaultUrl:
      'https://iemis.kpese.gov.pk/ords/r/emis/human-resource-management-information-system-hrmis/login',
    icon: '/assets/aistudio/20260903_200547_79893d25.png',
    color: '#065F46',
  },
];

/**
 * Normalizes and validates a social media or website URL so it opens reliably on Android & Desktop.
 */
export function normalizeAndValidateSchoolUrl(
  rawUrl: string,
  linkId?: 'facebook' | 'youtube' | 'whatsapp' | 'iemis'
): { isValid: boolean; normalizedUrl: string; error?: string } {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return {
      isValid: false,
      normalizedUrl: '',
      error: 'URL is empty. Please enter a valid https:// address.',
    };
  }

  let candidate = trimmed;

  // Handle WhatsApp phone number or wa.me shorthand
  if (linkId === 'whatsapp' && /^\+?\d[\d\s-]{7,15}$/.test(candidate)) {
    let digits = candidate.replace(/\D/g, '');
    if (digits.startsWith('03')) {
      digits = `92${digits.slice(1)}`;
    }
    candidate = `https://wa.me/${digits}`;
  } else if (
    !/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(candidate) &&
    !candidate.startsWith('mailto:') &&
    !candidate.startsWith('tel:')
  ) {
    candidate = `https://${candidate.replace(/^\/+/, '')}`;
  }

  // Convert desktop-only web.facebook.com to canonical www.facebook.com so Android opens native Facebook app
  candidate = candidate.replace(
    /^https?:\/\/web\.facebook\.com\b/i,
    'https://www.facebook.com'
  );

  try {
    const parsed = new URL(candidate);
    const allowedProtocols = ['https:', 'http:', 'whatsapp:', 'fb:', 'vnd.youtube:', 'intent:'];
    if (!allowedProtocols.includes(parsed.protocol)) {
      return {
        isValid: false,
        normalizedUrl: candidate,
        error: 'Unsupported URL protocol. Use https://',
      };
    }
    if (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      (!parsed.hostname || !parsed.hostname.includes('.'))
    ) {
      return {
        isValid: false,
        normalizedUrl: candidate,
        error: 'Please enter a complete domain name (e.g. https://www.facebook.com/...)',
      };
    }
    return { isValid: true, normalizedUrl: parsed.toString() };
  } catch {
    return {
      isValid: false,
      normalizedUrl: candidate,
      error: 'Invalid URL format. Please enter a valid https:// link.',
    };
  }
}

interface SchoolSocialLinksCardProps {
  lang?: 'en' | 'ur';
  onShowToast?: (msg: string, type?: 'success' | 'error') => void;
  title?: string;
}

export const SchoolSocialLinksCard: React.FC<SchoolSocialLinksCardProps> = ({
  lang = 'en',
  onShowToast,
  title,
}) => {
  const [aboutData, setAboutData] = useState<SchoolAboutData>(() =>
    StorageService.getSchoolAbout()
  );
  const [editingLinkId, setEditingLinkId] = useState<
    'facebook' | 'youtube' | 'whatsapp' | 'iemis' | null
  >(null);
  const [quickLinkDraftUrl, setQuickLinkDraftUrl] = useState<string>('');
  const [quickLinkError, setQuickLinkError] = useState<string | null>(null);

  useEffect(() => {
    const refresh = () => setAboutData(StorageService.getSchoolAbout());
    window.addEventListener('gps-school-about-updated', refresh);
    return () => window.removeEventListener('gps-school-about-updated', refresh);
  }, []);

  const handleQuickSaveLinkUrl = (item: FourSocialLinkItem) => {
    const check = normalizeAndValidateSchoolUrl(quickLinkDraftUrl, item.id);
    if (!check.isValid) {
      setQuickLinkError(check.error || 'Please enter a valid https:// URL.');
      return;
    }
    const updated: SchoolAboutData = {
      ...aboutData,
      [item.urlKey]: check.normalizedUrl,
    };
    setAboutData(updated);
    StorageService.saveSchoolAbout(updated);
    setEditingLinkId(null);
    setQuickLinkError(null);
    onShowToast?.(`${item.name} link updated and saved permanently!`, 'success');
  };

  const handleOpenSingleLink = (e: React.MouseEvent, item: FourSocialLinkItem) => {
    e.preventDefault();
    e.stopPropagation();

    const rawUrl = aboutData[item.urlKey] || item.defaultUrl;
    const check = normalizeAndValidateSchoolUrl(rawUrl, item.id);

    if (!check.isValid || !check.normalizedUrl) {
      setEditingLinkId(item.id);
      setQuickLinkDraftUrl(rawUrl || item.defaultUrl);
      setQuickLinkError(
        check.error || `The ${item.name} link is missing or invalid. Please enter a valid URL.`
      );
      onShowToast?.(`Please enter a valid URL for ${item.name}.`, 'error');
      return;
    }

    const targetUrl = check.normalizedUrl;
    const isAndroidApkWebView =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'appassets.androidplatform.net' ||
        Boolean((window as unknown as { AndroidBridge?: unknown }).AndroidBridge));

    if (isAndroidApkWebView) {
      window.location.assign(targetUrl);
      return;
    }

    const anchor = document.createElement('a');
    anchor.href = targetUrl;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  };

  return (
    <div data-testid="school-social-links-card" className="space-y-2.5 pt-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
          {title ||
            (lang === 'ur'
              ? 'آفیشل سوشل میڈیا اور محکمانہ لنکس'
              : 'Official Clickable Social Media & Department Links')}
        </h4>
        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
          {lang === 'ur'
            ? 'اوپن کرنے کے لیے کسی بھی لنک پر کلک کریں'
            : 'Tap any link to open in app / browser'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {FOUR_REMAINING_LINKS.map((item) => {
          const currentUrl = aboutData[item.urlKey] || item.defaultUrl;
          const currentLabel = aboutData[item.labelKey] || item.defaultLabel;
          const urlCheck = normalizeAndValidateSchoolUrl(currentUrl, item.id);
          const isEditingThisLink = editingLinkId === item.id;

          return (
            <div key={item.id} className="space-y-1.5">
              <div className="flex items-stretch gap-1.5">
                <a
                  href={urlCheck.isValid ? urlCheck.normalizedUrl : '#'}
                  onClick={(e) => handleOpenSingleLink(e, item)}
                  data-testid={`social-link-${item.id}`}
                  style={{ backgroundColor: item.color }}
                  className="flex-1 p-3 rounded-2xl text-white text-xs font-black flex items-center justify-between shadow-sm hover:opacity-95 active:scale-98 transition-all cursor-pointer select-none"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 shadow-xs">
                      <img
                        src={item.icon}
                        alt={item.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] uppercase tracking-wider text-white/85 font-bold leading-none">
                          {item.name}
                        </span>
                        {!urlCheck.isValid && (
                          <span className="text-[9px] bg-rose-900/90 text-white px-1.5 py-0.5 rounded-full">
                            Fix URL
                          </span>
                        )}
                      </div>
                      <div className="truncate font-black text-xs mt-0.5">{currentLabel}</div>
                    </div>
                  </div>
                  <ExternalLink size={15} className="shrink-0 ml-2 text-white/90" />
                </a>

                <button
                  type="button"
                  onClick={() => {
                    if (isEditingThisLink) {
                      setEditingLinkId(null);
                      setQuickLinkError(null);
                    } else {
                      setEditingLinkId(item.id);
                      setQuickLinkDraftUrl(currentUrl || item.defaultUrl);
                      setQuickLinkError(null);
                    }
                  }}
                  className="px-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 cursor-pointer"
                  title={`Edit ${item.name} URL`}
                >
                  <Link2 size={14} />
                </button>
              </div>

              {isEditingThisLink && (
                <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-600 space-y-1.5">
                  <div className="text-[10px] font-black text-slate-700 dark:text-slate-200">
                    Update {item.name} URL:
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="url"
                      value={quickLinkDraftUrl}
                      onChange={(e) => {
                        setQuickLinkDraftUrl(e.target.value);
                        setQuickLinkError(null);
                      }}
                      placeholder={item.defaultUrl}
                      className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => handleQuickSaveLinkUrl(item)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center gap-1 cursor-pointer"
                    >
                      <Check size={12} />
                      <span>Save</span>
                    </button>
                  </div>
                  {quickLinkError && (
                    <div className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                      {quickLinkError}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
