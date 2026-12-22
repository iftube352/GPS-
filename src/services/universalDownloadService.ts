export interface ActiveDownloadItem {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sizeFormatted: string;
  blob?: Blob;
  dataUrl?: string;
  serverRelayUrl: string;
  directStaticUrl?: string;
  isApk: boolean;
  isZip: boolean;
  createdAt: number;
  label?: string;
}

export type UniversalDownloadItem = ActiveDownloadItem;

const blobRegistry = new Map<string, Blob>();
let isInterceptorInstalled = false;

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return 'Ready';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function guessMimeType(fileName: string, fallback = 'application/octet-stream'): string {
  const lower = (fileName || '').toLowerCase();
  if (lower.endsWith('.apk')) return 'application/vnd.android.package-archive';
  if (lower.endsWith('.zip')) return 'application/zip';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.json')) return 'application/json';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.doc')) return 'application/msword';
  if (lower.endsWith('.docx'))
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (lower.endsWith('.xls')) return 'application/vnd.ms-excel';
  if (lower.endsWith('.xlsx'))
    return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (lower.endsWith('.bat') || lower.endsWith('.sh') || lower.endsWith('.txt'))
    return 'text/plain;charset=utf-8';
  return fallback;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string) || '');
    reader.onerror = (e) => reject(e);
    reader.readAsDataURL(blob);
  });
}

function triggerHiddenIframeDownload(url: string) {
  try {
    const iframe = document.createElement('iframe');
    iframe.style.display = 'none';
    iframe.setAttribute('aria-hidden', 'true');
    iframe.src = url;
    document.body.appendChild(iframe);
    window.setTimeout(() => {
      try {
        iframe.remove();
      } catch {
        // ignore cleanup error
      }
    }, 60000);
  } catch {
    // ignore
  }
}

export const UniversalDownloadService = {
  getRegisteredBlob(blobUrl: string): Blob | undefined {
    return blobRegistry.get(blobUrl);
  },

  /**
   * Uploads a Blob or DataURL to the local Vite server relay (/api/relay-download)
   * so it can be downloaded via a real HTTP Content-Disposition: attachment stream
   * even inside restricted preview iframes.
   */
  async registerServerRelay(
    fileName: string,
    mimeType: string,
    blobOrDataUrl: Blob | string
  ): Promise<string> {
    try {
      const base64Data =
        typeof blobOrDataUrl === 'string'
          ? blobOrDataUrl
          : await blobToBase64(blobOrDataUrl);

      const response = await fetch('/api/relay-download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName,
          mimeType,
          base64Data,
        }),
      });
      if (response.ok) {
        const data = await response.json();
        if (data && data.downloadUrl) {
          return data.downloadUrl;
        }
      }
    } catch {
      // Fallback if server relay is unreachable
    }
    return '';
  },

  /**
   * Triggers a download for a static server URL (.apk, .zip, or asset)
   * and opens the Universal Download & USB Transfer bar so the user always succeeds.
   */
  async triggerUrlDownload(
    urlPath: string,
    fileName: string,
    label?: string
  ): Promise<ActiveDownloadItem> {
    const cleanUrl = urlPath.startsWith('http')
      ? urlPath
      : `${urlPath.startsWith('/') ? '' : '/'}${urlPath}`;
    const isApk = fileName.toLowerCase().endsWith('.apk') || cleanUrl.includes('.apk');
    const isZip = fileName.toLowerCase().endsWith('.zip') || cleanUrl.includes('.zip');
    const mimeType = guessMimeType(fileName);

    const isUsbZip =
      isZip &&
      (fileName.includes('USB_Installer') ||
        cleanUrl.includes('USB_Installer') ||
        cleanUrl.includes('download-usb-zip'));

    const serverStreamUrl = isApk
      ? `/api/download-apk?filename=${encodeURIComponent(fileName)}&t=${Date.now()}`
      : isUsbZip
      ? `/api/download-usb-zip?filename=${encodeURIComponent(fileName)}&t=${Date.now()}`
      : isZip && cleanUrl.includes('Project')
      ? `/api/download-project-zip?filename=${encodeURIComponent(fileName)}&t=${Date.now()}`
      : `${cleanUrl}${cleanUrl.includes('?') ? '&' : '?'}t=${Date.now()}`;

    // Trigger immediate direct download via bypassed anchor click (avoids silent iframe blocking in Chrome/WebView)
    let triggeredDirect = false;
    try {
      const a = document.createElement('a');
      a.href = serverStreamUrl;
      a.download = fileName;
      a.rel = 'noopener';
      a.dataset.universalBypass = 'true';
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      window.setTimeout(() => {
        try {
          a.remove();
        } catch {
          // ignore
        }
      }, 2000);
      triggeredDirect = true;
    } catch {
      triggeredDirect = false;
    }
    if (!triggeredDirect) {
      triggerHiddenIframeDownload(serverStreamUrl);
    }

    const item: ActiveDownloadItem = {
      id: `dl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      fileName,
      mimeType,
      sizeBytes: isApk ? 33402961 : isUsbZip ? 37554829 : 0,
      sizeFormatted: isApk ? '31.86 MB' : isUsbZip ? '35.82 MB' : 'Ready',
      serverRelayUrl: serverStreamUrl,
      directStaticUrl: serverStreamUrl,
      isApk,
      isZip,
      createdAt: Date.now(),
      label: label || fileName,
    };

    window.dispatchEvent(new CustomEvent('gps-universal-download-ready', { detail: item }));
    return item;
  },

  /**
   * Triggers a download for any in-memory Blob, DataURL, or text content,
   * registering it with the server HTTP attachment relay AND opening the
   * Universal Download & USB Transfer bar.
   * Supports both (fileName, content, mimeType) and (content, fileName, mimeType).
   */
  async triggerBlobOrDataDownload(
    firstArg: string | Blob,
    secondArg: Blob | string,
    mimeType?: string,
    label?: string
  ): Promise<ActiveDownloadItem> {
    let fileName: string;
    let content: Blob | string;

    if (
      firstArg instanceof Blob ||
      (typeof firstArg === 'string' && firstArg.startsWith('data:'))
    ) {
      content = firstArg;
      fileName = typeof secondArg === 'string' ? secondArg : 'GPS_Chambai_Export';
    } else {
      fileName = firstArg;
      content = secondArg;
    }

    const resolvedMime = mimeType || guessMimeType(fileName);
    let blob: Blob;
    let dataUrl: string | undefined;

    if (content instanceof Blob) {
      blob = content;
    } else if (typeof content === 'string' && content.startsWith('data:')) {
      dataUrl = content;
      const parts = content.split(',');
      const bstr = atob(parts[1] || '');
      const u8 = new Uint8Array(bstr.length);
      for (let i = 0; i < bstr.length; i++) {
        u8[i] = bstr.charCodeAt(i);
      }
      blob = new Blob([u8], { type: resolvedMime });
    } else {
      blob = new Blob([content], { type: resolvedMime });
    }

    const relayUrl = await this.registerServerRelay(fileName, resolvedMime, dataUrl || blob);
    if (relayUrl) {
      try {
        const a = document.createElement('a');
        a.href = relayUrl;
        a.download = fileName;
        a.rel = 'noopener';
        a.dataset.universalBypass = 'true';
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        window.setTimeout(() => {
          try {
            a.remove();
          } catch {
            // ignore
          }
        }, 2000);
      } catch {
        triggerHiddenIframeDownload(relayUrl);
      }
    }

    const item: ActiveDownloadItem = {
      id: `dl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      fileName,
      mimeType: resolvedMime,
      sizeBytes: blob.size,
      sizeFormatted: formatBytes(blob.size),
      blob,
      dataUrl,
      serverRelayUrl: relayUrl,
      isApk: fileName.toLowerCase().endsWith('.apk'),
      isZip: fileName.toLowerCase().endsWith('.zip'),
      createdAt: Date.now(),
      label: label || fileName,
    };

    window.dispatchEvent(new CustomEvent('gps-universal-download-ready', { detail: item }));
    return item;
  },

  /**
   * Opens the native OS "Save As" file picker (works in Chrome/Edge even inside iframes)
   * so users can save directly to their PC or a USB-connected Android phone (MTP folder).
   * Supports both (item: ActiveDownloadItem) and (blob: Blob, fileName: string, mimeType?: string).
   */
  async saveWithNativeFilePicker(
    itemOrBlob: ActiveDownloadItem | Blob,
    fileNameArg?: string,
    mimeTypeArg?: string
  ): Promise<boolean> {
    try {
      const anyWindow = window as unknown as {
        showSaveFilePicker?: (opts: unknown) => Promise<{
          createWritable: () => Promise<{
            write: (data: Blob | BufferSource | string) => Promise<void>;
            close: () => Promise<void>;
          }>;
        }>;
      };

      const isBlobArg = itemOrBlob instanceof Blob;
      const targetFileName = isBlobArg
        ? fileNameArg || 'GPS_Chambai_Kohat_1.6.5.apk'
        : itemOrBlob.fileName;
      const targetMimeType = isBlobArg
        ? mimeTypeArg || itemOrBlob.type || guessMimeType(targetFileName)
        : itemOrBlob.mimeType || guessMimeType(targetFileName);

      if (typeof anyWindow.showSaveFilePicker === 'function') {
        const ext = targetFileName.includes('.')
          ? `.${targetFileName.split('.').pop()!.toLowerCase()}`
          : '';
        const handle = await anyWindow.showSaveFilePicker({
          suggestedName: targetFileName,
          types: ext
            ? [
                {
                  description: `${ext.toUpperCase()} File`,
                  accept: { [targetMimeType]: [ext] },
                },
              ]
            : undefined,
        });

        let blobToWrite: Blob | undefined = isBlobArg ? itemOrBlob : itemOrBlob.blob;
        if (!blobToWrite && !isBlobArg && itemOrBlob.serverRelayUrl) {
          const resp = await fetch(itemOrBlob.serverRelayUrl);
          blobToWrite = await resp.blob();
        }
        if (blobToWrite) {
          const writable = await handle.createWritable();
          await writable.write(blobToWrite);
          await writable.close();
          return true;
        }
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return false;
      }
    }
    return false;
  },

  /**
   * Installs a global interceptor so ANY programmatic `a.click()` with `a.download`
   * across all 25 modules automatically routes through the Universal Download & USB Transfer Engine.
   */
  installGlobalInterceptor() {
    if (isInterceptorInstalled || typeof window === 'undefined') return;
    isInterceptorInstalled = true;

    // 1. Keep a 5-minute reference to every Blob passed to URL.createObjectURL
    const origCreateObjectURL = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (obj: Blob | MediaSource): string => {
      const url = origCreateObjectURL(obj);
      if (obj instanceof Blob) {
        blobRegistry.set(url, obj);
        setTimeout(() => blobRegistry.delete(url), 5 * 60 * 1000);
      }
      return url;
    };

    // 2. Intercept HTMLAnchorElement.prototype.click when .download is set
    const origAnchorClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      try {
        if (this.dataset?.universalBypass === 'true') {
          return origAnchorClick.apply(this);
        }
        const dlAttr = this.getAttribute('download');
        const href = this.getAttribute('href') || this.href || '';

        if (dlAttr !== null && href) {
          const fileName = dlAttr || href.split('/').pop()?.split('?')[0] || 'GPS_Chambai_File';

          if (href.startsWith('blob:')) {
            const cachedBlob = blobRegistry.get(href);
            if (cachedBlob) {
              UniversalDownloadService.triggerBlobOrDataDownload(
                fileName,
                cachedBlob,
                cachedBlob.type || guessMimeType(fileName)
              );
              return origAnchorClick.apply(this);
            }
          } else if (href.startsWith('data:')) {
            UniversalDownloadService.triggerBlobOrDataDownload(
              fileName,
              href,
              guessMimeType(fileName)
            );
            return origAnchorClick.apply(this);
          } else if (
            href.startsWith('/api/download-') ||
            href.startsWith('/api/relay-download')
          ) {
            return origAnchorClick.apply(this);
          } else if (
            href.includes('.apk') ||
            href.includes('.zip') ||
            href.startsWith('/') ||
            href.startsWith('http')
          ) {
            UniversalDownloadService.triggerUrlDownload(href, fileName);
            return origAnchorClick.apply(this);
          }
        }
      } catch {
        // ignore interceptor error and proceed with native click
      }
      return origAnchorClick.apply(this);
    };
  },
};
