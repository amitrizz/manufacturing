import React from 'react';
import { Download, Share, MoreVertical, Smartphone } from 'lucide-react';
import { Modal } from './ui';

export function InstallGuideModal({
  open,
  onClose,
  isIos,
}: {
  open: boolean;
  onClose: () => void;
  isIos: boolean;
}) {
  return (
    <Modal open={open} title="Install Manufacturing ERP App" onClose={onClose}>
      <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300">
        <div className="flex items-center gap-3 rounded-xl bg-blue-50 p-3 dark:bg-blue-950/40">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Smartphone className="h-5 w-5" />
          </div>
          <div>
            <div className="font-bold text-slate-900 dark:text-white">Install on your home screen</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Launch full-screen like a native app with instant access.
            </div>
          </div>
        </div>

        {isIos ? (
          <ol className="space-y-2.5 text-sm">
            <li className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-white">
                1
              </span>
              <span>
                Tap the <Share className="mx-0.5 inline h-4 w-4 text-blue-600" /> <strong>Share</strong> button at the bottom of Safari.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-white">
                2
              </span>
              <span>
                Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
              </span>
            </li>
          </ol>
        ) : (
          <ol className="space-y-2.5 text-sm">
            <li className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-white">
                1
              </span>
              <span>
                Tap the <MoreVertical className="mx-0.5 inline h-4 w-4 text-blue-600" /> <strong>Browser Menu</strong> (top-right in Chrome / Edge).
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-white">
                2
              </span>
              <span>
                Tap <Download className="mx-0.5 inline h-4 w-4 text-blue-600" /> <strong>Install app</strong> or <strong>Add to Home screen</strong>.
              </span>
            </li>
          </ol>
        )}

        <button
          onClick={onClose}
          className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
        >
          Got it
        </button>
      </div>
    </Modal>
  );
}
