import { useEffect, useRef } from 'react';

export interface OverlayEntry {
  id: string;
  close: () => void;
}

export interface SubViewEntry {
  id: string;
  onBack: () => void;
}

export interface UnsavedChangesGuard {
  id: string;
  label?: string;
  isDirty: () => boolean;
  onSave: () => Promise<boolean> | boolean;
  onDiscard?: () => void;
}

export type BackResolutionResult =
  | 'modal_dismissed'
  | 'overlay_closed'
  | 'subview_closed'
  | 'dirty_prompted'
  | 'navigated_back'
  | 'exit_prompted';

let seqCounter = 0;
function nextHandlerId(prefix: string): string {
  seqCounter += 1;
  return `${prefix}_${seqCounter}`;
}

class NavigationGuardManager {
  private overlayStack: OverlayEntry[] = [];
  private subViewStack: SubViewEntry[] = [];
  private unsavedGuards: UnsavedChangesGuard[] = [];

  registerOverlay(id: string, close: () => void): () => void {
    this.overlayStack = this.overlayStack.filter((item) => item.id !== id);
    this.overlayStack.push({ id, close });
    return () => {
      this.overlayStack = this.overlayStack.filter((item) => item.id !== id);
    };
  }

  registerSubView(id: string, onBack: () => void): () => void {
    this.subViewStack = this.subViewStack.filter((item) => item.id !== id);
    this.subViewStack.push({ id, onBack });
    return () => {
      this.subViewStack = this.subViewStack.filter((item) => item.id !== id);
    };
  }

  registerUnsavedGuard(guard: UnsavedChangesGuard): () => void {
    this.unsavedGuards = this.unsavedGuards.filter((g) => g.id !== guard.id);
    this.unsavedGuards.push(guard);
    return () => {
      this.unsavedGuards = this.unsavedGuards.filter((g) => g.id !== guard.id);
    };
  }

  getOverlayCount(): number {
    return this.overlayStack.length;
  }

  getSubViewCount(): number {
    return this.subViewStack.length;
  }

  getActiveDirtyGuard(): UnsavedChangesGuard | null {
    for (let i = this.unsavedGuards.length - 1; i >= 0; i--) {
      const g = this.unsavedGuards[i];
      try {
        if (g.isDirty()) return g;
      } catch {
        // ignore guard errors
      }
    }
    return null;
  }

  closeTopOverlay(): boolean {
    if (this.overlayStack.length === 0) return false;
    const top = this.overlayStack[this.overlayStack.length - 1];
    this.overlayStack = this.overlayStack.slice(0, -1);
    try {
      top.close();
    } catch {
      // ignore close errors
    }
    return true;
  }

  popTopSubView(): boolean {
    if (this.subViewStack.length === 0) return false;
    const top = this.subViewStack[this.subViewStack.length - 1];
    this.subViewStack = this.subViewStack.slice(0, -1);
    try {
      top.onBack();
    } catch {
      // ignore subview back errors
    }
    return true;
  }

  /**
   * Resolves hardware/software Back press according to strict priority:
   * 1. Dismiss open Exit or Unsaved Changes modal if open.
   * 2. Close topmost open overlay/modal/dialog/preview/menu.
   * 3. If dirty form is active and either leaving subview or screen, prompt Save / Discard / Stay.
   * 4. Pop nested sub-view/sub-screen if active.
   * 5. Navigate back to true previous screen when not on home.
   * 6. Show Exit Confirmation dialog when on Home Screen with no open overlays.
   */
  resolveBackPress(params: {
    activeScreen: string;
    hasExitPromptOpen: boolean;
    closeExitPrompt: () => void;
    hasUnsavedPromptOpen: boolean;
    closeUnsavedPrompt: () => void;
    openUnsavedPrompt: (guard: UnsavedChangesGuard, proceedAction: () => void) => void;
    navigateBackScreen: () => void;
    openExitPrompt: () => void;
  }): BackResolutionResult {
    if (params.hasUnsavedPromptOpen) {
      params.closeUnsavedPrompt();
      return 'modal_dismissed';
    }
    if (params.hasExitPromptOpen) {
      params.closeExitPrompt();
      return 'modal_dismissed';
    }
    if (this.overlayStack.length > 0) {
      this.closeTopOverlay();
      return 'overlay_closed';
    }

    const dirtyGuard = this.getActiveDirtyGuard();

    if (this.subViewStack.length > 0) {
      if (dirtyGuard) {
        params.openUnsavedPrompt(dirtyGuard, () => {
          this.popTopSubView();
        });
        return 'dirty_prompted';
      }
      this.popTopSubView();
      return 'subview_closed';
    }

    if (params.activeScreen !== 'home') {
      if (dirtyGuard) {
        params.openUnsavedPrompt(dirtyGuard, () => {
          params.navigateBackScreen();
        });
        return 'dirty_prompted';
      }
      params.navigateBackScreen();
      return 'navigated_back';
    }

    params.openExitPrompt();
    return 'exit_prompted';
  }

  clearAllForTesting(): void {
    this.overlayStack = [];
    this.subViewStack = [];
    this.unsavedGuards = [];
  }
}

export const NavigationGuardService = new NavigationGuardManager();

export function requestAppExitDialog(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gps-request-app-exit'));
  }
}

export function isRunningInNativeAndroidShell(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as { AndroidBridge?: unknown };
  if (win.AndroidBridge) return true;
  if (typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)) {
    return window.location.hostname === 'appassets.androidplatform.net';
  }
  return false;
}

export function executeNativeOrWebAppExit(): 'native_finish' | 'web_closed' {
  if (typeof window !== 'undefined') {
    try {
      if (isRunningInNativeAndroidShell()) {
        const res = window.prompt('__GPS_EXIT_APP__', 'EXIT');
        if (res === 'EXIT') {
          return 'native_finish';
        }
      }
    } catch {
      // ignore prompt failure
    }
    try {
      window.close();
    } catch {
      // ignore browser tab close restriction
    }
  }
  return 'web_closed';
}

export function useOverlayBackHandler(
  isOpen: boolean,
  onClose: () => void,
  idPrefix: string = 'overlay'
): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const stableIdRef = useRef<string>(nextHandlerId(idPrefix));

  useEffect(() => {
    if (!isOpen) return;
    return NavigationGuardService.registerOverlay(stableIdRef.current, () => {
      onCloseRef.current();
    });
  }, [isOpen]);
}

export function useSubViewBackHandler(
  isActive: boolean,
  onBack: () => void,
  idPrefix: string = 'subview'
): void {
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;
  const stableIdRef = useRef<string>(nextHandlerId(idPrefix));

  useEffect(() => {
    if (!isActive) return;
    return NavigationGuardService.registerSubView(stableIdRef.current, () => {
      onBackRef.current();
    });
  }, [isActive]);
}

export function useUnsavedChangesGuard(
  isDirty: boolean,
  onSave: () => Promise<boolean> | boolean,
  label?: string,
  onDiscard?: () => void
): void {
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;
  const onDiscardRef = useRef(onDiscard);
  onDiscardRef.current = onDiscard;
  const stableIdRef = useRef<string>(nextHandlerId('form_guard'));

  useEffect(() => {
    if (!isDirty) return;
    return NavigationGuardService.registerUnsavedGuard({
      id: stableIdRef.current,
      label,
      isDirty: () => isDirtyRef.current,
      onSave: () => onSaveRef.current(),
      onDiscard: () => onDiscardRef.current?.(),
    });
  }, [isDirty, label]);
}
