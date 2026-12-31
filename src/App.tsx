import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { X, Sparkles, WifiOff, RefreshCw, Crown } from 'lucide-react';
import {
  AdConfig,
  CellSlot,
  LayoutId,
  LoadedPhoto,
  PhotoTransform,
  PrintSettings,
} from './types';
import { LAYOUTS } from './utils/layoutEngine';
import { triggerPrint, savePhotoAsJpg } from './utils/printEngine';
import { generateMultiSamplePhotos } from './utils/samplePhoto';
import { loadAdConfig, saveAdConfig } from './utils/adStorage';
import { useAuth } from './contexts/AuthContext';
import { WinTitleBar } from './components/WinTitleBar';
import { WinMenuBar } from './components/WinMenuBar';
import { ControlsPanel } from './components/ControlsPanel';
import { PhotoCanvasPreview } from './components/PhotoCanvasPreview';
import { CSharpModal } from './components/CSharpModal';
import { HelpModal } from './components/HelpModal';
import { AboutModal } from './components/AboutModal';
import { AdSlot } from './components/AdSlot';
import { AdSettingsModal } from './components/AdSettingsModal';
import { SubscriptionModal } from './components/SubscriptionModal';
import { PrintAdCountdownModal } from './components/PrintAdCountdownModal';
import { AdminPanel } from './components/AdminPanel';

const DEFAULT_TRANSFORM: PhotoTransform = {
  zoom: 1.0,
  panX: 0,
  panY: 0,
  rotation: 0,
};

function createSlotsForLayout(
  layoutId: LayoutId,
  photos: LoadedPhoto[]
): CellSlot[] {
  const layout = LAYOUTS.find((l) => l.id === layoutId) || LAYOUTS[0];
  return Array.from({ length: layout.photoCount }, (_, idx) => {
    let photoId: string | null = null;
    if (photos.length > 0) {
      // Friendly default distribution for 8-photo layout with 3 photos: 6 + 1 + 1
      if (layout.photoCount === 8 && photos.length === 3) {
        if (idx < 6) photoId = photos[0].id;
        else if (idx === 6) photoId = photos[1].id;
        else photoId = photos[2].id;
      } else {
        photoId = photos[idx % photos.length].id;
      }
    }
    return {
      photoId,
      transform: { ...DEFAULT_TRANSFORM },
    };
  });
}

function loadImageElement(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = dataUrl;
  });
}

function rotateDataUrl90(dataUrl: string): Promise<{
  dataUrl: string;
  image: HTMLImageElement;
  width: number;
  height: number;
}> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalHeight;
      canvas.height = img.naturalWidth;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      const nextUrl = canvas.toDataURL('image/jpeg', 0.95);
      loadImageElement(nextUrl)
        .then((rotatedImg) => {
          resolve({
            dataUrl: nextUrl,
            image: rotatedImg,
            width: rotatedImg.naturalWidth,
            height: rotatedImg.naturalHeight,
          });
        })
        .catch(reject);
    };
    img.onerror = reject;
    img.src = dataUrl;
  });
}

export function App() {
  const [loadedPhotos, setLoadedPhotos] = useState<LoadedPhoto[]>([]);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [selectedLayoutId, setSelectedLayoutId] = useState<LayoutId>('8-photo');
  const [cellSlots, setCellSlots] = useState<CellSlot[]>(() =>
    createSlotsForLayout('8-photo', [])
  );
  const [activeSlotIndex, setActiveSlotIndex] = useState<number>(0);

  const [settings, setSettings] = useState<PrintSettings>({
    quantity: 1,
    fitMode: 'center-crop',
    showCutLines: true,
    showBorder: false,
    borderColor: '#cbd5e1',
    borderWidthPx: 2,
  });

  const {
    firebaseUser,
    isAdmin,
    isOnline,
    isSubscriptionActive,
    isOfflineProAllowed,
    offlinePassPlanName,
    publicConfig,
  } = useAuth();
  const isBlockedOffline = !isOnline && !isOfflineProAllowed;

  const [currentRoute, setCurrentRoute] = useState<'studio' | 'admin'>(() =>
    window.location.pathname.replace(/\/+$/, '') === '/admin' ? 'admin' : 'studio'
  );
  const navigate = useCallback((route: 'studio' | 'admin') => {
    const targetPath = route === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setCurrentRoute(route);
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentRoute(
        window.location.pathname.replace(/\/+$/, '') === '/admin'
          ? 'admin'
          : 'studio'
      );
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const [isCSharpOpen, setIsCSharpOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isAdSettingsOpen, setIsAdSettingsOpen] = useState(false);
  const [isSubscriptionOpen, setIsSubscriptionOpen] = useState(false);
  const [isPrintCountdownOpen, setIsPrintCountdownOpen] = useState(false);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [adConfig, setAdConfig] = useState<AdConfig>(() => loadAdConfig());

  const handleSaveAdConfig = useCallback((nextConfig: AdConfig) => {
    setAdConfig(nextConfig);
    saveAdConfig(nextConfig);
  }, []);

  const effectiveAdConfig = useMemo<AdConfig>(() => {
    const isPaidSubscriber = isSubscriptionActive && !isAdmin;
    if (isPaidSubscriber || publicConfig?.adsEnabled === false) {
      return { ...adConfig, enabled: false };
    }
    if ((adConfig.mode === 'preview' || adConfig.mode === 'adsterra') && publicConfig) {
      const globalAdsterraBottom = publicConfig.adsterraBottomKey?.trim() || '';
      const globalAdsterraSidebar = publicConfig.adsterraSidebarKey?.trim() || '';
      if (globalAdsterraBottom || globalAdsterraSidebar) {
        return {
          ...adConfig,
          mode: 'adsterra',
          adsterraScriptHost:
            publicConfig.adsterraScriptHost?.trim() || adConfig.adsterraScriptHost,
          adsterraBottomKey: globalAdsterraBottom || adConfig.adsterraBottomKey,
          adsterraSidebarKey: globalAdsterraSidebar || adConfig.adsterraSidebarKey,
          adsterraBottomWidth:
            publicConfig.adsterraBottomWidth || adConfig.adsterraBottomWidth,
          adsterraBottomHeight:
            publicConfig.adsterraBottomHeight || adConfig.adsterraBottomHeight,
          adsterraSidebarWidth:
            publicConfig.adsterraSidebarWidth || adConfig.adsterraSidebarWidth,
          adsterraSidebarHeight:
            publicConfig.adsterraSidebarHeight || adConfig.adsterraSidebarHeight,
        };
      }
      if (
        adConfig.mode === 'preview' &&
        publicConfig.adsensePublisherId &&
        publicConfig.adsensePublisherId.trim()
      ) {
        return {
          ...adConfig,
          mode: 'adsense',
          adsensePublisherId: publicConfig.adsensePublisherId.trim(),
          adsenseBottomSlotId:
            publicConfig.adsenseBottomSlotId?.trim() || adConfig.adsenseBottomSlotId,
          adsenseSidebarSlotId:
            publicConfig.adsenseSidebarSlotId?.trim() || adConfig.adsenseSidebarSlotId,
        };
      }
    }
    return adConfig;
  }, [adConfig, isAdmin, isSubscriptionActive, publicConfig]);

  const globalFileInputRef = useRef<HTMLInputElement | null>(null);
  const currentLayout = LAYOUTS.find((l) => l.id === selectedLayoutId) || LAYOUTS[0];

  // Load sample pack helper
  const handleLoadSamplePack = useCallback(async () => {
    const samples = generateMultiSamplePhotos();
    const loaded: LoadedPhoto[] = [];
    for (const s of samples) {
      try {
        const image = await loadImageElement(s.dataUrl);
        loaded.push({
          id: `${s.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: s.name,
          image,
          dataUrl: s.dataUrl,
          width: image.naturalWidth,
          height: image.naturalHeight,
        });
      } catch {
        // skip failed sample
      }
    }
    if (loaded.length > 0) {
      setLoadedPhotos(loaded);
      setSelectedPhotoId(loaded[0].id);
      setCellSlots(createSlotsForLayout(selectedLayoutId, loaded));
      setActiveSlotIndex(0);
    }
  }, [selectedLayoutId]);

  // Initial load with sample pack so preview sheet is immediately ready
  const hasInitializedRef = useRef(false);
  useEffect(() => {
    if (hasInitializedRef.current) return;
    hasInitializedRef.current = true;
    void handleLoadSamplePack();
  }, [handleLoadSamplePack]);

  // Handle adding multiple files from disk / drag & drop
  const handleFilesSelected = useCallback(
    async (files: FileList | File[]) => {
      const fileArray = Array.from(files).filter((f) =>
        f.type.startsWith('image/')
      );
      if (fileArray.length === 0) return;

      const added: LoadedPhoto[] = [];
      for (const file of fileArray) {
        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
          const image = await loadImageElement(dataUrl);
          added.push({
            id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: file.name,
            image,
            dataUrl,
            width: image.naturalWidth,
            height: image.naturalHeight,
          });
        } catch {
          // ignore unreadable image file
        }
      }

      if (added.length === 0) return;

      const nextPhotos = [...loadedPhotos, ...added];
      setLoadedPhotos(nextPhotos);
      setCellSlots((prevSlots) => {
        const emptyCount = prevSlots.filter((s) => !s.photoId).length;
        if (emptyCount === prevSlots.length) {
          return createSlotsForLayout(selectedLayoutId, nextPhotos);
        }
        return prevSlots;
      });
      setSelectedPhotoId(added[0].id);
    },
    [loadedPhotos, selectedLayoutId]
  );

  // Switch layout while preserving as many assigned photos as possible
  const handleSelectLayout = useCallback(
    (layoutId: LayoutId) => {
      setSelectedLayoutId(layoutId);
      setActiveSlotIndex(0);
      setCellSlots(createSlotsForLayout(layoutId, loadedPhotos));
    },
    [loadedPhotos]
  );

  // Remove photo from library and clear slots referencing it
  const handleRemovePhoto = useCallback(
    (photoId: string) => {
      const remaining = loadedPhotos.filter((p) => p.id !== photoId);
      setLoadedPhotos(remaining);
      if (selectedPhotoId === photoId) {
        setSelectedPhotoId(remaining[0]?.id || null);
      }
      setCellSlots((prevSlots) =>
        prevSlots.map((slot) =>
          slot.photoId === photoId
            ? { ...slot, photoId: remaining[0]?.id || null }
            : slot
        )
      );
    },
    [loadedPhotos, selectedPhotoId]
  );

  // Rotate photo source 90° inside the library (single async execution)
  const handleRotatePhotoInLibrary = useCallback(
    async (photoId: string) => {
      const target = loadedPhotos.find((p) => p.id === photoId);
      if (!target) return;
      try {
        const rotated = await rotateDataUrl90(target.dataUrl);
        setLoadedPhotos((current) =>
          current.map((p) =>
            p.id === photoId
              ? {
                  ...p,
                  dataUrl: rotated.dataUrl,
                  image: rotated.image,
                  width: rotated.width,
                  height: rotated.height,
                }
              : p
          )
        );
      } catch {
        // ignore failed rotation
      }
    },
    [loadedPhotos]
  );

  // Slot transforms & rotation
  const handleUpdateSlotTransform = useCallback(
    (slotIndex: number, updater: (prev: PhotoTransform) => PhotoTransform) => {
      setCellSlots((prev) =>
        prev.map((slot, idx) =>
          idx === slotIndex
            ? { ...slot, transform: updater(slot.transform) }
            : slot
        )
      );
    },
    []
  );

  const handleRotateSelectedSlot = useCallback(() => {
    handleUpdateSlotTransform(activeSlotIndex, (prev) => ({
      ...prev,
      rotation: (prev.rotation + 90) % 360,
    }));
  }, [activeSlotIndex, handleUpdateSlotTransform]);

  const handleRotateAllPhotos = useCallback(() => {
    setCellSlots((prev) =>
      prev.map((slot) => ({
        ...slot,
        transform: {
          ...slot.transform,
          rotation: (slot.transform.rotation + 90) % 360,
        },
      }))
    );
  }, []);

  const handleResetTransform = useCallback(() => {
    setCellSlots((prev) =>
      prev.map((slot) => ({
        ...slot,
        transform: { ...DEFAULT_TRANSFORM },
      }))
    );
  }, []);

  // Slot photo assignment helpers
  const handleAssignPhotoToSlot = useCallback(
    (slotIndex: number, photoId: string) => {
      setCellSlots((prev) =>
        prev.map((slot, idx) =>
          idx === slotIndex ? { ...slot, photoId } : slot
        )
      );
    },
    []
  );

  const handleFileDroppedOnSlot = useCallback(
    async (slotIndex: number, file: File) => {
      if (!file.type.startsWith('image/')) return;
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const image = await loadImageElement(dataUrl);
        const newPhoto: LoadedPhoto = {
          id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          image,
          dataUrl,
          width: image.naturalWidth,
          height: image.naturalHeight,
        };
        setLoadedPhotos((prev) => [...prev, newPhoto]);
        setSelectedPhotoId(newPhoto.id);
        setCellSlots((prev) =>
          prev.map((slot, idx) =>
            idx === slotIndex
              ? { photoId: newPhoto.id, transform: { ...DEFAULT_TRANSFORM } }
              : slot
          )
        );
      } catch {
        // ignore invalid dropped file
      }
    },
    []
  );

  const handleAutoDistributeSlots = useCallback(() => {
    if (loadedPhotos.length === 0) return;
    setCellSlots((prev) =>
      prev.map((slot, idx) => ({
        ...slot,
        photoId: loadedPhotos[idx % loadedPhotos.length].id,
      }))
    );
  }, [loadedPhotos]);

  const handleFillAllWithSelected = useCallback(() => {
    const targetId = selectedPhotoId || loadedPhotos[0]?.id || null;
    if (!targetId) return;
    setCellSlots((prev) =>
      prev.map((slot) => ({
        ...slot,
        photoId: targetId,
      }))
    );
  }, [selectedPhotoId, loadedPhotos]);

  // Print & Save
  const executePrintNow = useCallback(() => {
    setIsPrintCountdownOpen(false);
    // Defer slightly so the countdown modal unmounts cleanly before print dialog opens
    window.setTimeout(() => {
      triggerPrint(loadedPhotos, currentLayout, cellSlots, settings);
    }, 80);
  }, [loadedPhotos, currentLayout, cellSlots, settings]);

  const handlePrint = useCallback(() => {
    if (isBlockedOffline) return;
    if (effectiveAdConfig.enabled) {
      setIsPrintCountdownOpen(true);
      return;
    }
    triggerPrint(loadedPhotos, currentLayout, cellSlots, settings);
  }, [
    isBlockedOffline,
    effectiveAdConfig.enabled,
    loadedPhotos,
    currentLayout,
    cellSlots,
    settings,
  ]);

  const handleSave = useCallback(() => {
    if (isBlockedOffline) return;
    savePhotoAsJpg(loadedPhotos, currentLayout, cellSlots, settings);
  }, [isBlockedOffline, loadedPhotos, currentLayout, cellSlots, settings]);

  // Keyboard shortcuts: Ctrl+O, Ctrl+P, Ctrl+S (only active in studio view & when allowed)
  useEffect(() => {
    if (currentRoute !== 'studio' || isBlockedOffline) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'o') {
        e.preventDefault();
        globalFileInputRef.current?.click();
      } else if (key === 'p') {
        e.preventDefault();
        handlePrint();
      } else if (key === 's') {
        e.preventDefault();
        handleSave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentRoute, isBlockedOffline, handlePrint, handleSave]);

  if (currentRoute === 'admin') {
    return <AdminPanel onBackToApp={() => navigate('studio')} />;
  }

  // Subscription-Only Offline Gate: Free / non-subscribed users MUST stay online
  if (isBlockedOffline) {
    return (
      <div className="h-screen w-screen bg-gradient-to-br from-slate-100 via-slate-50 to-blue-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-3xl shadow-xl p-7 text-center space-y-4">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700">
            <WifiOff className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Internet Connection Required
            </h1>
            <p className="text-xs text-slate-600 mt-2 leading-relaxed">
              Free version sirf <strong>internet connect</strong> hone par kaam
              karta hai. Kripya apna Wi-Fi / Hotspot on karein aur{' '}
              <strong>Retry</strong> dabayein.
            </p>
          </div>
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-3.5 text-left text-xs text-blue-950 flex items-start gap-2.5">
            <Crown className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Offline Use Sirf Pro Subscription Par</p>
              <p className="text-[11px] text-blue-900/80 mt-0.5">
                Online aakar <strong>₹2 / 15 Days Pro Pass</strong> activate
                karein — uske baad aap bina internet ke bhi ad-free 4×6 print
                kar sakte hain.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (window.electronAPI?.retryOnline) {
                void window.electronAPI.retryOnline();
              } else {
                window.location.reload();
              }
            }}
            className="w-full py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry Connection</span>
          </button>
          <p className="text-[10px] text-slate-400">Photo 4×6 Print Studio</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-100 text-slate-900 overflow-hidden">
      {/* Hidden global file input for Menu / Ctrl+O */}
      <input
        ref={globalFileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/jpg,image/png,image/bmp,image/webp"
        className="hidden"
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            void handleFilesSelected(e.target.files);
          }
          e.target.value = '';
        }}
      />

      {/* Offline Pro Mode Strip (hidden on print) */}
      {!isOnline && isOfflineProAllowed && (
        <div className="bg-emerald-600 text-white px-4 py-1 text-[11px] font-semibold flex items-center justify-center gap-2 print:hidden">
          <Crown className="w-3.5 h-3.5 text-amber-200 shrink-0" />
          <span>
            Offline Pro Mode Active ({offlinePassPlanName || 'Pro Pass'}) — Ads disabled &amp; printing enabled
          </span>
        </div>
      )}

      {/* Global Announcement Banner (from Admin Panel) */}
      {publicConfig?.announcement?.trim() && !announcementDismissed && (
        <div className="bg-indigo-600 text-white px-4 py-1.5 text-xs flex items-center justify-between gap-3 print:hidden">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="truncate font-medium">
              {publicConfig.announcement.trim()}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAnnouncementDismissed(true)}
            className="text-indigo-200 hover:text-white p-0.5 rounded cursor-pointer shrink-0"
            title="Dismiss announcement"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Application Header */}
      <WinTitleBar
        onOpenCSharp={() => setIsCSharpOpen(true)}
        onOpenAbout={() => setIsAboutOpen(true)}
        onOpenSubscription={() => setIsSubscriptionOpen(true)}
        onOpenAdmin={() => navigate('admin')}
        isAdmin={isAdmin}
        isSubscriptionActive={isSubscriptionActive}
        userEmail={firebaseUser?.email ?? null}
      />

      {/* Desktop Menu Bar */}
      <WinMenuBar
        onSelectPhotoClick={() => globalFileInputRef.current?.click()}
        onPrintClick={handlePrint}
        onSaveClick={handleSave}
        selectedLayout={selectedLayoutId}
        onSelectLayout={handleSelectLayout}
        showCutLines={settings.showCutLines}
        onToggleCutLines={() =>
          setSettings((prev) => ({ ...prev, showCutLines: !prev.showCutLines }))
        }
        showBorder={settings.showBorder}
        onToggleBorder={() =>
          setSettings((prev) => ({ ...prev, showBorder: !prev.showBorder }))
        }
        onResetTransform={handleResetTransform}
        onRotateSelectedSlot={handleRotateSelectedSlot}
        onRotateAllPhotos={handleRotateAllPhotos}
        onAutoDistribute={handleAutoDistributeSlots}
        onLoadSamplePack={() => void handleLoadSamplePack()}
        onOpenCSharp={() => setIsCSharpOpen(true)}
        onOpenHelp={() => setIsHelpOpen(true)}
        onOpenAbout={() => setIsAboutOpen(true)}
        onOpenAdSettings={() => setIsAdSettingsOpen(true)}
        onOpenSubscription={() => setIsSubscriptionOpen(true)}
        onOpenAdmin={() => navigate('admin')}
      />

      {/* Main Studio Workspace */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
        <ControlsPanel
          loadedPhotos={loadedPhotos}
          selectedPhotoId={selectedPhotoId}
          onSelectPhoto={setSelectedPhotoId}
          onFilesSelected={(files) => void handleFilesSelected(files)}
          onLoadSamplePack={() => void handleLoadSamplePack()}
          onRemovePhoto={handleRemovePhoto}
          onRotatePhotoInLibrary={(id) => void handleRotatePhotoInLibrary(id)}
          selectedLayoutId={selectedLayoutId}
          onSelectLayout={handleSelectLayout}
          settings={settings}
          onUpdateSettings={setSettings}
          onRotateSelectedSlot={handleRotateSelectedSlot}
          onRotateAllPhotos={handleRotateAllPhotos}
          onAutoDistributeSlots={handleAutoDistributeSlots}
          onFillAllWithSelected={handleFillAllWithSelected}
          onPrint={handlePrint}
          onSave={handleSave}
          onOpenCSharp={() => setIsCSharpOpen(true)}
          activeSlotIndex={activeSlotIndex}
          cellSlots={cellSlots}
          onApplyDistribution={setCellSlots}
          adConfig={effectiveAdConfig}
          onOpenAdSettings={() => setIsAdSettingsOpen(true)}
        />

        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          <PhotoCanvasPreview
            loadedPhotos={loadedPhotos}
            layout={currentLayout}
            cellSlots={cellSlots}
            settings={settings}
            activeSlotIndex={activeSlotIndex}
            onSelectSlot={setActiveSlotIndex}
            onAssignPhotoToSlot={handleAssignPhotoToSlot}
            onFileDroppedOnSlot={(idx, file) =>
              void handleFileDroppedOnSlot(idx, file)
            }
            onUpdateSlotTransform={handleUpdateSlotTransform}
            onRotateSelectedSlot={handleRotateSelectedSlot}
            onRotateAllPhotos={handleRotateAllPhotos}
          />
          <AdSlot
            placement="bottom"
            config={effectiveAdConfig}
            onOpenSettings={() => setIsAdSettingsOpen(true)}
          />
        </div>
      </div>

      {/* Modals */}
      <CSharpModal
        isOpen={isCSharpOpen}
        onClose={() => setIsCSharpOpen(false)}
      />
      <HelpModal isOpen={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
      <AboutModal isOpen={isAboutOpen} onClose={() => setIsAboutOpen(false)} />
      <AdSettingsModal
        isOpen={isAdSettingsOpen}
        config={adConfig}
        onSave={handleSaveAdConfig}
        onClose={() => setIsAdSettingsOpen(false)}
      />
      <SubscriptionModal
        isOpen={isSubscriptionOpen}
        onClose={() => setIsSubscriptionOpen(false)}
        onOpenAdmin={() => {
          setIsSubscriptionOpen(false);
          navigate('admin');
        }}
      />
      <PrintAdCountdownModal
        isOpen={isPrintCountdownOpen}
        waitSeconds={5}
        adConfig={effectiveAdConfig}
        onProceedPrint={executePrintNow}
        onCancel={() => setIsPrintCountdownOpen(false)}
        onOpenSubscription={() => setIsSubscriptionOpen(true)}
        onOpenAdSettings={() => setIsAdSettingsOpen(true)}
      />
    </div>
  );
}

export default App;
