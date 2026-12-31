import React, { useEffect, useRef, useState } from 'react';
import { ExternalLink, Megaphone, Settings2 } from 'lucide-react';
import { AdConfig } from '../types';
import {
  buildAdsterraSrcDoc,
  DEFAULT_ADSTERRA_BOTTOM_KEY,
  DEFAULT_ADSTERRA_HOST,
  DEFAULT_ADSTERRA_SIDEBAR_KEY,
  ensureAdSenseScriptLoaded,
  isValidAdsterraKey,
  isValidPublisherId,
  isValidSlotId,
  sanitizeExternalUrl,
  sanitizeImageUrl,
} from '../utils/adStorage';

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

interface AdSlotProps {
  placement: 'bottom' | 'sidebar';
  config: AdConfig;
  onOpenSettings: () => void;
}

export const AdSlot: React.FC<AdSlotProps> = ({
  placement,
  config,
  onOpenSettings,
}) => {
  const insRef = useRef<HTMLModElement | null>(null);
  const pushedKeyRef = useRef<string>('');
  const [adRefreshTick, setAdRefreshTick] = useState(0);

  const isVisible =
    config.enabled &&
    (placement === 'bottom' ? config.showBottomBanner : config.showSidebarAd);

  const slotId =
    placement === 'bottom'
      ? config.adsenseBottomSlotId.trim()
      : config.adsenseSidebarSlotId.trim();
  const publisherId = config.adsensePublisherId.trim();
  const isAdSenseReady =
    config.mode === 'adsense' &&
    isValidPublisherId(publisherId) &&
    isValidSlotId(slotId);

  useEffect(() => {
    if (!isVisible || !isAdSenseReady) return;
    const loaded = ensureAdSenseScriptLoaded(publisherId);
    if (!loaded || !insRef.current) return;

    const pushKey = `${publisherId}:${slotId}:${placement}`;
    if (pushedKeyRef.current === pushKey) return;
    pushedKeyRef.current = pushKey;

    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // AdSense script blocked or not yet ready in local preview
    }
  }, [isVisible, isAdSenseReady, publisherId, slotId, placement]);

  if (!isVisible) return null;

  const isBottom = placement === 'bottom';
  const custom = isBottom
    ? config.customBottomBanner
    : config.customSidebarBanner;

  const adsterraHost = (config.adsterraScriptHost || DEFAULT_ADSTERRA_HOST)
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^\/\//, '')
    .replace(/\/+$/, '');
  const adsterraKey = isBottom
    ? (config.adsterraBottomKey || '').trim()
    : (config.adsterraSidebarKey || '').trim();
  const adsterraWidth = isBottom
    ? config.adsterraBottomWidth || 728
    : config.adsterraSidebarWidth || 300;
  const adsterraHeight = isBottom
    ? config.adsterraBottomHeight || 90
    : config.adsterraSidebarHeight || 250;
  const useStaticAdPage =
    config.mode === 'adsterra' &&
    adsterraHost === DEFAULT_ADSTERRA_HOST &&
    adsterraKey === (isBottom ? DEFAULT_ADSTERRA_BOTTOM_KEY : DEFAULT_ADSTERRA_SIDEBAR_KEY);
  const staticAdUrl = isBottom
    ? '/ads/bottom-728x90.html'
    : '/ads/sidebar-300x250.html';
  const adsterraSrcDoc =
    config.mode === 'adsterra' && !useStaticAdPage && isValidAdsterraKey(adsterraKey)
      ? buildAdsterraSrcDoc(
          adsterraHost,
          adsterraKey,
          adsterraWidth,
          adsterraHeight
        )
      : null;

  const isAdsterraActive =
    isVisible && config.mode === 'adsterra' && (useStaticAdPage || Boolean(adsterraSrcDoc));

  // Refresh ONLY the Adsterra ad iframe every 22 minutes (never touches app state or AdSense)
  useEffect(() => {
    if (!isAdsterraActive) return;
    const REFRESH_INTERVAL_MS = 22 * 60 * 1000;
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (window.matchMedia && window.matchMedia('print').matches) return;
      setAdRefreshTick((prev) => prev + 1);
    }, REFRESH_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [isAdsterraActive]);

  // 1. GOOGLE ADSENSE MODE
  if (config.mode === 'adsense' && isAdSenseReady) {
    return (
      <div
        className={`print:hidden shrink-0 bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs relative ${
          isBottom
            ? 'mx-3 lg:mx-4 mb-2.5 px-3 py-2 flex flex-col items-center justify-center min-h-[108px]'
            : 'p-2.5 flex flex-col items-center justify-center min-h-[160px]'
        }`}
      >
        <div className="w-full flex items-center justify-between mb-1">
          <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
            Advertisement
          </span>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Ad Settings"
            className="text-[10px] text-slate-400 hover:text-blue-600 flex items-center gap-0.5 cursor-pointer"
          >
            <Settings2 className="w-3 h-3" />
          </button>
        </div>
        <ins
          ref={insRef}
          className="adsbygoogle block w-full text-center"
          style={
            isBottom
              ? { minHeight: 50, maxHeight: 90 }
              : { minHeight: 90, maxHeight: 250 }
          }
          data-ad-client={publisherId}
          data-ad-slot={slotId}
          data-ad-format={isBottom ? 'horizontal' : 'rectangle'}
          data-full-width-responsive="true"
        />
      </div>
    );
  }

  // 1B. ADSTERRA BANNER MODE (real same-origin /ads/*.html page isolates atOptions & preserves URL/Referrer)
  if (config.mode === 'adsterra' && (useStaticAdPage || adsterraSrcDoc)) {
    return (
      <div
        className={`print:hidden shrink-0 bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs relative ${
          isBottom
            ? 'mx-3 lg:mx-4 mb-2.5 px-3 py-2 flex flex-col items-center justify-center min-h-[118px]'
            : 'p-2.5 flex flex-col items-center justify-center min-h-[280px]'
        }`}
      >
        <div className="w-full flex items-center justify-between mb-1">
          <span className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
            Advertisement
          </span>
          <button
            type="button"
            onClick={onOpenSettings}
            title="Ad Settings"
            className="text-[10px] text-slate-400 hover:text-blue-600 flex items-center gap-0.5 cursor-pointer"
          >
            <Settings2 className="w-3 h-3" />
          </button>
        </div>
        <div className="w-full flex items-center justify-center overflow-x-auto rounded-lg bg-slate-50 border border-slate-200/70">
          <iframe
            key={useStaticAdPage ? undefined : `adsterra-${placement}-${adRefreshTick}`}
            title={`Adsterra ${placement} banner`}
            {...(useStaticAdPage
              ? {
                  src:
                    adRefreshTick > 0
                      ? `${staticAdUrl}?v=2&r=${adRefreshTick}`
                      : `${staticAdUrl}?v=2`,
                }
              : { srcDoc: adsterraSrcDoc || undefined })}
            width={adsterraWidth}
            height={adsterraHeight}
            scrolling="no"
            referrerPolicy="strict-origin-when-cross-origin"
            className="border-0 block max-w-full bg-transparent shrink-0"
            style={{
              width: adsterraWidth,
              height: adsterraHeight,
              minWidth: Math.min(adsterraWidth, 300),
            }}
          />
        </div>
      </div>
    );
  }

  // 2. CUSTOM SPONSOR BANNER MODE
  if (config.mode === 'custom') {
    const safeLink = sanitizeExternalUrl(custom.linkUrl);
    const safeImg = sanitizeImageUrl(custom.imageUrl);

    const content = isBottom ? (
      <div className="flex items-center justify-between gap-3 w-full">
        <div className="flex items-center gap-3 min-w-0">
          {safeImg ? (
            <img
              src={safeImg}
              alt={custom.title || 'Sponsor banner'}
              className="h-11 w-20 sm:w-28 object-cover rounded-lg border border-slate-200 shrink-0"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
              <Megaphone className="w-4 h-4" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
                Sponsored
              </span>
              <p className="text-xs font-bold text-slate-900 truncate">
                {custom.title || 'Your Sponsor Headline'}
              </p>
            </div>
            {custom.subtitle && (
              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                {custom.subtitle}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {safeLink && (
            <span className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs transition-colors">
              <span>{custom.ctaLabel || 'Open'}</span>
              <ExternalLink className="w-3 h-3" />
            </span>
          )}
        </div>
      </div>
    ) : (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
            Sponsored
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onOpenSettings();
            }}
            title="Configure Ads"
            className="text-slate-400 hover:text-blue-600 cursor-pointer"
          >
            <Settings2 className="w-3.5 h-3.5" />
          </button>
        </div>
        {safeImg && (
          <img
            src={safeImg}
            alt={custom.title || 'Sponsor banner'}
            className="w-full h-24 object-cover rounded-xl border border-slate-200"
            referrerPolicy="no-referrer"
          />
        )}
        <div>
          <p className="text-xs font-bold text-slate-900 leading-snug">
            {custom.title || 'Sponsor Banner'}
          </p>
          {custom.subtitle && (
            <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
              {custom.subtitle}
            </p>
          )}
        </div>
        {safeLink && (
          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold transition-colors">
            <span>{custom.ctaLabel || 'Learn More'}</span>
            <ExternalLink className="w-3 h-3" />
          </div>
        )}
      </div>
    );

    const wrapperClass = isBottom
      ? 'print:hidden shrink-0 mx-3 lg:mx-4 mb-2.5 bg-white border border-slate-200/90 hover:border-blue-300 rounded-2xl px-3.5 py-2 shadow-xs transition-colors flex items-center justify-between gap-2'
      : 'print:hidden shrink-0 bg-white border border-slate-200/90 hover:border-blue-300 rounded-2xl p-3 shadow-xs transition-colors block';

    if (safeLink) {
      return (
        <div className={wrapperClass}>
          <a
            href={safeLink}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="flex-1 min-w-0 block"
          >
            {content}
          </a>
          {isBottom && (
            <button
              type="button"
              onClick={onOpenSettings}
              title="Ad Settings"
              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-slate-100 shrink-0 cursor-pointer"
            >
              <Settings2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      );
    }

    return <div className={wrapperClass}>{content}</div>;
  }

  // 3. PREVIEW PLACEHOLDER MODE (or AdSense/Adsterra missing IDs yet)
  const missingAdSenseNote =
    config.mode === 'adsense' && !isAdSenseReady
      ? 'AdSense ID / Slot ID daalne ke liye click karein'
      : config.mode === 'adsterra' && !useStaticAdPage && !adsterraSrcDoc
        ? 'Adsterra Banner Key / Script paste karne ke liye click karein'
        : isBottom
          ? 'Horizontal Banner Ad (728×90) — Adsterra ya AdSense lagayein'
          : 'Sidebar Ad Slot (300×250) — Adsterra ya AdSense lagayein';

  return (
    <div
      className={`print:hidden shrink-0 border-2 border-dashed border-slate-300 bg-slate-50/90 hover:bg-blue-50/50 hover:border-blue-400 rounded-2xl transition-colors ${
        isBottom
          ? 'mx-3 lg:mx-4 mb-2.5 px-3.5 py-2 flex items-center justify-between gap-3'
          : 'p-3 text-center space-y-1.5'
      }`}
    >
      <div
        className={`flex items-center gap-2.5 min-w-0 ${
          isBottom ? '' : 'flex-col justify-center'
        }`}
      >
        <div className="w-8 h-8 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-blue-600 shadow-2xs shrink-0">
          <Megaphone className="w-4 h-4" />
        </div>
        <div className={isBottom ? 'min-w-0' : ''}>
          <div
            className={`flex items-center gap-1.5 ${
              isBottom ? '' : 'justify-center'
            }`}
          >
            <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-600">
              Ad Slot
            </span>
            <span className="text-xs font-bold text-slate-700 truncate">
              {isBottom ? 'Banner Ad Space' : 'Sidebar Ad Space'}
            </span>
          </div>
          <p className="text-[10px] text-slate-500 mt-0.5 truncate">
            {missingAdSenseNote}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenSettings}
        className={`px-3 py-1.5 rounded-xl bg-white hover:bg-blue-600 text-slate-700 hover:text-white border border-slate-300 hover:border-blue-600 text-[11px] font-bold shadow-2xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0 ${
          isBottom ? '' : 'w-full mt-1'
        }`}
      >
        <Settings2 className="w-3.5 h-3.5" />
        <span>Ad Setup</span>
      </button>
    </div>
  );
};
