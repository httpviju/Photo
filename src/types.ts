export type LayoutId =
  | '1-photo'
  | 'wallet-2'
  | '2-photo'
  | '4-photo'
  | '8-photo'
  | '16-photo'
  | 'id-35x45-6'
  | 'id-25x36-8';

export interface PhotoCell {
  x: number; // pixel in 1200x1800 canvas (300 DPI)
  y: number;
  width: number;
  height: number;
  label?: string;
  physicalMm?: { width: number; height: number };
}

export interface LayoutConfig {
  id: LayoutId;
  name: string;
  hindiLabel: string;
  description: string;
  photoCount: number;
  isIdPhoto?: boolean;
  cells: PhotoCell[];
}

export interface PhotoTransform {
  zoom: number;
  panX: number; // offset in percentage (-50 to 50)
  panY: number;
  rotation: number; // 0, 90, 180, 270
}

export interface LoadedPhoto {
  id: string;
  name: string;
  image: HTMLImageElement;
  dataUrl: string;
  width: number;
  height: number;
}

export interface CellSlot {
  photoId: string | null;
  transform: PhotoTransform;
}

export interface PrintSettings {
  quantity: number; // sheets to print
  fitMode: 'center-crop' | 'fit-entire';
  showCutLines: boolean;
  showBorder: boolean;
  borderColor: string;
  borderWidthPx: number;
}

export type AdMode = 'preview' | 'adsense' | 'adsterra' | 'custom';

export interface CustomAdBanner {
  title: string;
  subtitle: string;
  ctaLabel: string;
  linkUrl: string;
  imageUrl: string;
}

export interface AdConfig {
  enabled: boolean;
  mode: AdMode;
  showBottomBanner: boolean;
  showSidebarAd: boolean;
  adsensePublisherId: string;
  adsenseBottomSlotId: string;
  adsenseSidebarSlotId: string;
  adsterraScriptHost: string;
  adsterraBottomKey: string;
  adsterraSidebarKey: string;
  adsterraBottomWidth: number;
  adsterraBottomHeight: number;
  adsterraSidebarWidth: number;
  adsterraSidebarHeight: number;
  customBottomBanner: CustomAdBanner;
  customSidebarBanner: CustomAdBanner;
}

export type SubscriptionStatus = 'free' | 'active' | 'expired' | 'suspended';
export type RequestStatus = 'pending' | 'approved' | 'rejected';

export interface UserAccount {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  subscriptionStatus: SubscriptionStatus;
  planId: string;
  planName: string;
  expiresAt: { toDate: () => Date; toMillis: () => number } | null;
  licenseKey: string;
  notes: string;
  createdAt?: { toDate: () => Date };
  updatedAt?: { toDate: () => Date };
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  priceInr: number;
  durationDays: number;
  maxDailyPrints: number;
  adsFree: boolean;
  active: boolean;
  features: string[];
  createdAt?: { toDate: () => Date };
  updatedAt?: { toDate: () => Date };
}

export interface SubscriptionRequest {
  id: string;
  userId: string;
  userEmail: string;
  userName: string;
  planId: string;
  planName: string;
  amountInr: number;
  paymentRef: string;
  verificationCode?: string;
  status: RequestStatus;
  adminNote: string;
  createdAt?: { toDate: () => Date };
  updatedAt?: { toDate: () => Date };
}

export interface AppPublicConfig {
  upiId: string;
  upiPayeeName: string;
  supportWhatsApp: string;
  announcement: string;
  adsEnabled: boolean;
  adsensePublisherId: string;
  adsenseBottomSlotId: string;
  adsenseSidebarSlotId: string;
  adsterraScriptHost?: string;
  adsterraBottomKey?: string;
  adsterraSidebarKey?: string;
  adsterraBottomWidth?: number;
  adsterraBottomHeight?: number;
  adsterraSidebarWidth?: number;
  adsterraSidebarHeight?: number;
  updatedAt?: { toDate: () => Date };
}

