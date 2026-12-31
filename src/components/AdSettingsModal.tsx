import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Megaphone,
  Save,
  ShieldCheck,
  Upload,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { AdConfig, AdMode, CustomAdBanner } from '../types';
import {
  DEFAULT_ADSTERRA_HOST,
  isValidAdsterraHost,
  isValidAdsterraKey,
  isValidPublisherId,
  isValidSlotId,
  parseAdsterraSnippet,
  sanitizeExternalUrl,
} from '../utils/adStorage';

interface AdSettingsModalProps {
  isOpen: boolean;
  config: AdConfig;
  onSave: (nextConfig: AdConfig) => void;
  onClose: () => void;
}

export const AdSettingsModal: React.FC<AdSettingsModalProps> = ({
  isOpen,
  config,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<AdConfig>(config);
  const [activeTab, setActiveTab] = useState<'bottom' | 'sidebar'>('bottom');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [adsterraPasteMsg, setAdsterraPasteMsg] = useState<string | null>(null);
  const bottomFileRef = useRef<HTMLInputElement | null>(null);
  const sidebarFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setDraft(config);
      setStatusMessage(null);
    }
  }, [isOpen, config]);

  if (!isOpen) return null;

  const updateCustom = (
    target: 'bottom' | 'sidebar',
    patch: Partial<CustomAdBanner>
  ) => {
    const key =
      target === 'bottom' ? 'customBottomBanner' : 'customSidebarBanner';
    setDraft((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        ...patch,
      },
    }));
  };

  const handleBannerImageUpload = (
    target: 'bottom' | 'sidebar',
    file: File | undefined
  ) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      updateCustom(target, { imageUrl: String(reader.result || '') });
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    onSave(draft);
    setStatusMessage('Ad settings saved!');
    setTimeout(() => {
      onClose();
    }, 550);
  };

  const pubValid =
    !draft.adsensePublisherId.trim() ||
    isValidPublisherId(draft.adsensePublisherId);
  const bottomSlotValid =
    !draft.adsenseBottomSlotId.trim() ||
    isValidSlotId(draft.adsenseBottomSlotId);
  const sidebarSlotValid =
    !draft.adsenseSidebarSlotId.trim() ||
    isValidSlotId(draft.adsenseSidebarSlotId);

  const activeCustom =
    activeTab === 'bottom'
      ? draft.customBottomBanner
      : draft.customSidebarBanner;
  const linkValid =
    !activeCustom.linkUrl.trim() ||
    Boolean(sanitizeExternalUrl(activeCustom.linkUrl));

  const adsterraHostValid =
    !draft.adsterraScriptHost.trim() ||
    isValidAdsterraHost(draft.adsterraScriptHost);
  const adsterraBottomKeyValid =
    !draft.adsterraBottomKey.trim() ||
    isValidAdsterraKey(draft.adsterraBottomKey);
  const adsterraSidebarKeyValid =
    !draft.adsterraSidebarKey.trim() ||
    isValidAdsterraKey(draft.adsterraSidebarKey);

  const handleAdsterraPaste = (target: 'bottom' | 'sidebar', raw: string) => {
    const parsed = parseAdsterraSnippet(raw);
    if (!parsed.key) {
      setAdsterraPasteMsg(
        'Adsterra key detect nahi hua — poora <script> banner code ya 32-char hex key paste karein.'
      );
      return;
    }
    setDraft((prev) => ({
      ...prev,
      mode: 'adsterra',
      adsterraScriptHost: parsed.host || prev.adsterraScriptHost || DEFAULT_ADSTERRA_HOST,
      ...(target === 'bottom'
        ? {
            adsterraBottomKey: parsed.key!,
            adsterraBottomWidth: parsed.width || prev.adsterraBottomWidth || 728,
            adsterraBottomHeight: parsed.height || prev.adsterraBottomHeight || 90,
          }
        : {
            adsterraSidebarKey: parsed.key!,
            adsterraSidebarWidth: parsed.width || prev.adsterraSidebarWidth || 300,
            adsterraSidebarHeight: parsed.height || prev.adsterraSidebarHeight || 250,
          }),
    }));
    setAdsterraPasteMsg(
      `${target === 'bottom' ? 'Bottom' : 'Sidebar'} banner detected (${parsed.width || (target === 'bottom' ? 728 : 300)}×${parsed.height || (target === 'bottom' ? 90 : 250)})!`
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 backdrop-blur-xs print:hidden"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden text-xs text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-white px-5 py-4 border-b border-slate-200/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
              <Megaphone className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-slate-900">
                Ad Settings (Adsterra / AdSense / Custom Banner)
              </h3>
              <p className="text-[11px] text-slate-500">
                4×6 print ya saved JPG par ads kabhi nahi aayenge
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto custom-scrollbar space-y-4">
          {/* Master Toggle & Placement Toggles */}
          <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-bold text-slate-900 text-xs">
                  Enable Ads in App UI
                </p>
                <p className="text-[11px] text-slate-500">
                  Off karne par saare ad slots hide ho jayenge
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.enabled}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, enabled: e.target.checked }))
                  }
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-slate-300 peer-checked:bg-blue-600 rounded-full transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-transform peer-checked:after:translate-x-5 shadow-inner" />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-200/70">
              <label className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showBottomBanner}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      showBottomBanner: e.target.checked,
                    }))
                  }
                  className="rounded border-slate-300 text-blue-600 w-4 h-4 cursor-pointer"
                />
                <span className="font-semibold text-slate-800">
                  Bottom Banner Ad (728×90)
                </span>
              </label>
              <label className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.showSidebarAd}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      showSidebarAd: e.target.checked,
                    }))
                  }
                  className="rounded border-slate-300 text-blue-600 w-4 h-4 cursor-pointer"
                />
                <span className="font-semibold text-slate-800">
                  Sidebar Ad Slot (300×250)
                </span>
              </label>
            </div>
          </div>

          {/* Ad Provider Mode Selector */}
          <div className="space-y-2">
            <label className="font-bold text-slate-900 text-xs block">
              Ad Mode Chunein
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  {
                    id: 'preview',
                    label: 'Preview Slot',
                    desc: 'Jagah dekhein',
                  },
                  {
                    id: 'adsterra',
                    label: 'Adsterra',
                    desc: 'Instant approval',
                  },
                  {
                    id: 'adsense',
                    label: 'Google AdSense',
                    desc: 'Live AdSense ID',
                  },
                  {
                    id: 'custom',
                    label: 'Custom Banner',
                    desc: 'Apna ad lagayein',
                  },
                ] as Array<{ id: AdMode; label: string; desc: string }>
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, mode: m.id }))}
                  className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                    draft.mode === m.id
                      ? 'border-blue-600 bg-blue-50/70 text-blue-950'
                      : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'
                  }`}
                >
                  <div className="font-bold text-xs">{m.label}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    {m.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* ADSTERRA BANNER CONFIGURATION */}
          {draft.mode === 'adsterra' && (
            <div className="bg-amber-50/60 border border-amber-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-start gap-2 text-[11px] text-amber-950">
                <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p>
                  Adsterra dashboard se apna <strong>728×90</strong> aur{' '}
                  <strong>300×250</strong> Banner <code>&lt;script&gt;</code> code
                  copy karke neeche paste karein — key, domain aur size automatically
                  extract ho jayega (isolated iframe me safely chalega).
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Paste Bottom Banner Code (728×90)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Adsterra 728×90 <script> code paste karein..."
                    onChange={(e) => {
                      if (e.target.value.trim()) {
                        handleAdsterraPaste('bottom', e.target.value);
                      }
                    }}
                    className="w-full px-3 py-1.5 rounded-xl border border-amber-300 bg-white font-mono text-[10px] focus:outline-none focus:ring-2 focus:ring-amber-400/30"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Paste Sidebar Banner Code (300×250)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Adsterra 300×250 <script> code paste karein..."
                    onChange={(e) => {
                      if (e.target.value.trim()) {
                        handleAdsterraPaste('sidebar', e.target.value);
                      }
                    }}
                    className="w-full px-3 py-1.5 rounded-xl border border-amber-300 bg-white font-mono text-[10px] focus:outline-none focus:ring-2 focus:ring-amber-400/30"
                  />
                </div>
              </div>

              {adsterraPasteMsg && (
                <p className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-2.5 py-1.5">
                  {adsterraPasteMsg}
                </p>
              )}

              <div>
                <label className="block font-semibold text-slate-800 mb-1">
                  Adsterra Script Host Domain
                </label>
                <input
                  type="text"
                  placeholder={DEFAULT_ADSTERRA_HOST}
                  value={draft.adsterraScriptHost}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      adsterraScriptHost: e.target.value,
                    }))
                  }
                  className={`w-full px-3 py-2 rounded-xl border bg-white font-mono text-xs focus:outline-none focus:ring-2 ${
                    adsterraHostValid
                      ? 'border-slate-300 focus:ring-amber-500/30'
                      : 'border-red-400 focus:ring-red-400/30'
                  }`}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Bottom Key ({draft.adsterraBottomWidth}×{draft.adsterraBottomHeight})
                  </label>
                  <input
                    type="text"
                    placeholder="32-char hex key"
                    value={draft.adsterraBottomKey}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        adsterraBottomKey: e.target.value,
                      }))
                    }
                    className={`w-full px-3 py-2 rounded-xl border bg-white font-mono text-xs focus:outline-none focus:ring-2 ${
                      adsterraBottomKeyValid
                        ? 'border-slate-300 focus:ring-amber-500/30'
                        : 'border-red-400 focus:ring-red-400/30'
                    }`}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Sidebar Key ({draft.adsterraSidebarWidth}×{draft.adsterraSidebarHeight})
                  </label>
                  <input
                    type="text"
                    placeholder="32-char hex key"
                    value={draft.adsterraSidebarKey}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        adsterraSidebarKey: e.target.value,
                      }))
                    }
                    className={`w-full px-3 py-2 rounded-xl border bg-white font-mono text-xs focus:outline-none focus:ring-2 ${
                      adsterraSidebarKeyValid
                        ? 'border-slate-300 focus:ring-amber-500/30'
                        : 'border-red-400 focus:ring-red-400/30'
                    }`}
                  />
                </div>
              </div>
              <p className="text-[10px] text-amber-900/80">
                Sabhi free users ke liye ek saath chalu karne ke liye ye keys{' '}
                <strong>Admin Panel → Settings</strong> me save karein.
              </p>
            </div>
          )}

          {/* GOOGLE ADSENSE CONFIGURATION */}
          {draft.mode === 'adsense' && (
            <div className="bg-blue-50/50 border border-blue-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-start gap-2 text-[11px] text-blue-900">
                <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <p>
                  Apna Google AdSense <strong>Publisher ID</strong> aur{' '}
                  <strong>Ad Unit Slot IDs</strong> dalein. Real ads aapke
                  approved live domain par show honge.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-800 mb-1">
                  AdSense Publisher ID (Client ID)
                </label>
                <input
                  type="text"
                  placeholder="ca-pub-1234567890123456"
                  value={draft.adsensePublisherId}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      adsensePublisherId: e.target.value,
                    }))
                  }
                  className={`w-full px-3 py-2 rounded-xl border bg-white font-mono text-xs focus:outline-none focus:ring-2 ${
                    pubValid
                      ? 'border-slate-300 focus:ring-blue-500/30'
                      : 'border-red-400 focus:ring-red-400/30'
                  }`}
                />
                {!pubValid && (
                  <p className="text-[10px] text-red-600 mt-1 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    Format hona chahiye: ca-pub-1234567890123456
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Bottom Banner Slot ID
                  </label>
                  <input
                    type="text"
                    placeholder="1234567890"
                    value={draft.adsenseBottomSlotId}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        adsenseBottomSlotId: e.target.value,
                      }))
                    }
                    className={`w-full px-3 py-2 rounded-xl border bg-white font-mono text-xs focus:outline-none focus:ring-2 ${
                      bottomSlotValid
                        ? 'border-slate-300 focus:ring-blue-500/30'
                        : 'border-red-400 focus:ring-red-400/30'
                    }`}
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Sidebar Slot ID
                  </label>
                  <input
                    type="text"
                    placeholder="0987654321"
                    value={draft.adsenseSidebarSlotId}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        adsenseSidebarSlotId: e.target.value,
                      }))
                    }
                    className={`w-full px-3 py-2 rounded-xl border bg-white font-mono text-xs focus:outline-none focus:ring-2 ${
                      sidebarSlotValid
                        ? 'border-slate-300 focus:ring-blue-500/30'
                        : 'border-red-400 focus:ring-red-400/30'
                    }`}
                  />
                </div>
              </div>
            </div>
          )}

          {/* CUSTOM SPONSOR BANNER CONFIGURATION */}
          {draft.mode === 'custom' && (
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
              <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-slate-200 w-fit">
                <button
                  type="button"
                  onClick={() => setActiveTab('bottom')}
                  className={`px-3 py-1 rounded-lg font-bold text-[11px] cursor-pointer transition-colors ${
                    activeTab === 'bottom'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Bottom Banner
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('sidebar')}
                  className={`px-3 py-1 rounded-lg font-bold text-[11px] cursor-pointer transition-colors ${
                    activeTab === 'sidebar'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sidebar Banner
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Headline / Title
                  </label>
                  <input
                    type="text"
                    value={activeCustom.title}
                    onChange={(e) =>
                      updateCustom(activeTab, { title: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-800 mb-1">
                    Button Text (CTA)
                  </label>
                  <input
                    type="text"
                    value={activeCustom.ctaLabel}
                    onChange={(e) =>
                      updateCustom(activeTab, { ctaLabel: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-800 mb-1">
                  Description / Subtitle
                </label>
                <input
                  type="text"
                  value={activeCustom.subtitle}
                  onChange={(e) =>
                    updateCustom(activeTab, { subtitle: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-800 mb-1">
                  Click Link URL (https://...)
                </label>
                <input
                  type="url"
                  placeholder="https://example.com"
                  value={activeCustom.linkUrl}
                  onChange={(e) =>
                    updateCustom(activeTab, { linkUrl: e.target.value })
                  }
                  className={`w-full px-3 py-2 rounded-xl border bg-white font-mono text-xs focus:outline-none focus:ring-2 ${
                    linkValid
                      ? 'border-slate-300 focus:ring-blue-500/30'
                      : 'border-red-400 focus:ring-red-400/30'
                  }`}
                />
                {!linkValid && (
                  <p className="text-[10px] text-red-600 mt-1">
                    Valid http:// ya https:// link dalein
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block font-semibold text-slate-800">
                  Banner Image (Upload ya Image URL)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="https://... (optional)"
                    value={
                      activeCustom.imageUrl.startsWith('data:')
                        ? 'Uploaded image'
                        : activeCustom.imageUrl
                    }
                    onChange={(e) =>
                      updateCustom(activeTab, { imageUrl: e.target.value })
                    }
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500/30"
                  />
                  <input
                    ref={activeTab === 'bottom' ? bottomFileRef : sidebarFileRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleBannerImageUpload(activeTab, e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      (activeTab === 'bottom'
                        ? bottomFileRef
                        : sidebarFileRef
                      ).current?.click()
                    }
                    className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload</span>
                  </button>
                  {activeCustom.imageUrl && (
                    <button
                      type="button"
                      onClick={() => updateCustom(activeTab, { imageUrl: '' })}
                      className="px-2.5 py-2 rounded-xl bg-white hover:bg-red-50 text-red-600 border border-slate-300 font-semibold cursor-pointer shrink-0"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Print Safety Note */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3 flex items-center gap-2 text-[11px] text-emerald-900">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>
              <strong>Print Safety Guarantee:</strong> Ads sirf screen UI par
              dikhayi denge — 4×6 printed photo sheet aur saved 300 DPI JPG
              bilkul clean rahenge.
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex items-center justify-between">
          <div className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1.5">
            {statusMessage && (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>{statusMessage}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Ad Settings</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
