import React, { useEffect, useState } from 'react';
import { Crown, Printer, Timer, X } from 'lucide-react';
import { AdConfig } from '../types';
import { AdSlot } from './AdSlot';

interface PrintAdCountdownModalProps {
  isOpen: boolean;
  waitSeconds?: number;
  adConfig: AdConfig;
  onProceedPrint: () => void;
  onCancel: () => void;
  onOpenSubscription: () => void;
  onOpenAdSettings: () => void;
}

export const PrintAdCountdownModal: React.FC<PrintAdCountdownModalProps> = ({
  isOpen,
  waitSeconds = 5,
  adConfig,
  onProceedPrint,
  onCancel,
  onOpenSubscription,
  onOpenAdSettings,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(waitSeconds);

  useEffect(() => {
    if (!isOpen) return;
    setSecondsLeft(waitSeconds);

    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [isOpen, waitSeconds]);

  if (!isOpen) return null;

  const isReady = secondsLeft <= 0;
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round(((waitSeconds - secondsLeft) / waitSeconds) * 100))
  );

  return (
    <div
      className="print:hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-countdown-title"
    >
      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-blue-100 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
              <Timer className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="print-countdown-title"
                className="text-sm font-bold text-slate-900 truncate"
              >
                {isReady
                  ? 'Print Ready!'
                  : `Preparing Print (${secondsLeft}s)`}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                Sponsored preview • Pro skips this wait
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancel print"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full transition-all duration-700 ease-linear ${
              isReady ? 'bg-emerald-500' : 'bg-blue-600'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Body */}
        <div className="p-4 space-y-3">
          <AdSlot
            placement="sidebar"
            config={adConfig}
            onOpenSettings={onOpenAdSettings}
          />

          <p className="text-[11px] text-center text-slate-500 leading-snug">
            {isReady
              ? 'Ab aap niche button dabakar apna 4×6 photo print kar sakte hain.'
              : `Free print ${secondsLeft} second${secondsLeft === 1 ? '' : 's'} me unlock hoga. Ad par click karna optional hai.`}
          </p>

          <button
            type="button"
            disabled={!isReady}
            onClick={onProceedPrint}
            className={`w-full py-2.5 px-4 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-colors ${
              isReady
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>
              {isReady ? 'Print Now' : `Please wait ${secondsLeft}s...`}
            </span>
          </button>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onCancel();
                onOpenSubscription();
              }}
              className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Instant Print (Pro)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
