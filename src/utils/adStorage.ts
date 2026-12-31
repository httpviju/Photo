import { AdConfig } from '../types';

const STORAGE_KEY = 'photo4x6_ad_config_v2';

export const DEFAULT_ADSTERRA_HOST = 'bauval.org/22';
export const DEFAULT_ADSTERRA_BOTTOM_KEY = '07270acd3a8197c1aa6d7e564c613076';
export const DEFAULT_ADSTERRA_SIDEBAR_KEY = '9c6d21fa16bf0a2dae075465e432d19e';

export const DEFAULT_AD_CONFIG: AdConfig = {
  enabled: true,
  mode: 'adsterra',
  showBottomBanner: true,
  showSidebarAd: true,
  adsensePublisherId: '',
  adsenseBottomSlotId: '',
  adsenseSidebarSlotId: '',
  adsterraScriptHost: DEFAULT_ADSTERRA_HOST,
  adsterraBottomKey: DEFAULT_ADSTERRA_BOTTOM_KEY,
  adsterraSidebarKey: DEFAULT_ADSTERRA_SIDEBAR_KEY,
  adsterraBottomWidth: 728,
  adsterraBottomHeight: 90,
  adsterraSidebarWidth: 300,
  adsterraSidebarHeight: 250,
  customBottomBanner: {
    title: 'Promote Your Studio or Brand Here',
    subtitle: 'Display your own sponsor banner, Adsterra, or Google AdSense',
    ctaLabel: 'Learn More',
    linkUrl: 'https://www.instagram.com/unfiltered.vijudo/',
    imageUrl: '',
  },
  customSidebarBanner: {
    title: 'Sponsor Banner',
    subtitle: '300×250 responsive sidebar ad placement',
    ctaLabel: 'Visit',
    linkUrl: 'https://www.instagram.com/unfiltered.vijudo/',
    imageUrl: '',
  },
};

export function isValidPublisherId(id: string): boolean {
  return /^ca-pub-\d{10,20}$/.test(id.trim());
}

export function isValidSlotId(id: string): boolean {
  return /^\d{5,20}$/.test(id.trim());
}

export function isValidAdsterraKey(key: string): boolean {
  return /^[a-fA-F0-9]{16,64}$/.test(key.trim());
}

function normalizeAdsterraHost(host: string): string {
  return host
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^\/\//, '')
    .replace(/\/+$/, '');
}

/**
 * Validates either a bare hostname (e.g. "www.highperformanceformat.com")
 * or a hostname + numeric/alphanumeric path prefix (e.g. "bauval.org/22").
 */
export function isValidAdsterraHost(host: string): boolean {
  const clean = normalizeAdsterraHost(host);
  if (!clean || clean.length > 100) return false;
  return /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+(\/[a-zA-Z0-9_-]+)*$/.test(clean);
}

export interface ParsedAdsterraSnippet {
  key: string | null;
  host: string | null;
  width: number | null;
  height: number | null;
}

/**
 * Extracts validated key, host (including optional path prefix like "bauval.org/22"),
 * width, and height from a pasted Adsterra banner code or plain hex key.
 */
export function parseAdsterraSnippet(raw: string): ParsedAdsterraSnippet {
  const text = raw.trim();
  if (!text) {
    return { key: null, host: null, width: null, height: null };
  }

  if (isValidAdsterraKey(text)) {
    return { key: text, host: null, width: null, height: null };
  }

  const keyFromOption = text.match(/['"]key['"]\s*:\s*['"]([a-fA-F0-9]{16,64})['"]/);
  const srcInvokeMatch = text.match(
    /(?:https?:)?\/\/([a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+)\/([a-fA-F0-9]{16,64})\/invoke\.js/i
  );
  const srcPrefixedMatch = text.match(
    /(?:https?:)?\/\/([a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+(?:\/[a-zA-Z0-9_-]+)+)\/([a-fA-F0-9]{16,64})(?:["'\s>?]|$)/i
  );

  const rawKey =
    keyFromOption?.[1] || srcInvokeMatch?.[2] || srcPrefixedMatch?.[2] || null;
  const rawHost =
    srcInvokeMatch?.[1] || srcPrefixedMatch?.[1] || null;

  const widthMatch = text.match(/['"]width['"]\s*:\s*['"]?(\d{2,4})['"]?/i);
  const heightMatch = text.match(/['"]height['"]\s*:\s*['"]?(\d{2,4})['"]?/i);

  const clampDim = (val: string | undefined): number | null => {
    if (!val) return null;
    const n = Number(val);
    if (!Number.isFinite(n) || n < 50 || n > 1200) return null;
    return Math.round(n);
  };

  const cleanHost = rawHost ? normalizeAdsterraHost(rawHost) : null;

  return {
    key: rawKey && isValidAdsterraKey(rawKey) ? rawKey : null,
    host: cleanHost && isValidAdsterraHost(cleanHost) ? cleanHost : null,
    width: clampDim(widthMatch?.[1]),
    height: clampDim(heightMatch?.[1]),
  };
}

/**
 * Builds an isolated HTML document strictly from validated Adsterra parameters so
 * multiple banner slots never collide on window.atOptions and document.write stays sandboxed.
 * Supports both path-prefix tags (https://bauval.org/22/<key>) and classic invoke.js tags.
 */
export function buildAdsterraSrcDoc(
  host: string,
  key: string,
  width: number,
  height: number
): string | null {
  const cleanHost = normalizeAdsterraHost(host || DEFAULT_ADSTERRA_HOST);
  const cleanKey = key.trim();
  if (!isValidAdsterraHost(cleanHost) || !isValidAdsterraKey(cleanKey)) {
    return null;
  }
  const safeW = Math.min(1200, Math.max(50, Math.round(Number(width) || 300)));
  const safeH = Math.min(1200, Math.max(50, Math.round(Number(height) || 250)));

  const scriptSrc = cleanHost.includes('/')
    ? `https://${cleanHost}/${cleanKey}`
    : `https://${cleanHost}/${cleanKey}/invoke.js`;

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  html, body {
    margin: 0;
    padding: 0;
    overflow: hidden;
    background: transparent;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
  }
</style>
</head>
<body>
<script type="text/javascript">
  atOptions = {
    'key' : '${cleanKey}',
    'format' : 'iframe',
    'height' : ${safeH},
    'width' : ${safeW},
    'params' : {}
  };
</script>
<script data-cfasync="false" type="text/javascript" src="${scriptSrc}"></script>
</body>
</html>`;
}

export function sanitizeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeImageUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  return sanitizeExternalUrl(trimmed) || '';
}

export function loadAdConfig(): AdConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_AD_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AdConfig>;
    return {
      ...DEFAULT_AD_CONFIG,
      ...parsed,
      customBottomBanner: {
        ...DEFAULT_AD_CONFIG.customBottomBanner,
        ...(parsed.customBottomBanner || {}),
      },
      customSidebarBanner: {
        ...DEFAULT_AD_CONFIG.customSidebarBanner,
        ...(parsed.customSidebarBanner || {}),
      },
    };
  } catch {
    return DEFAULT_AD_CONFIG;
  }
}

export function saveAdConfig(config: AdConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Safely injects the official Google AdSense script once when a valid ca-pub ID is configured.
 */
export function ensureAdSenseScriptLoaded(publisherId: string): boolean {
  const cleanId = publisherId.trim();
  if (!isValidPublisherId(cleanId)) return false;

  const existing = document.getElementById('google-adsense-script') as HTMLScriptElement | null;
  if (existing) {
    return true;
  }

  const script = document.createElement('script');
  script.id = 'google-adsense-script';
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(cleanId)}`;
  document.head.appendChild(script);
  return true;
}
