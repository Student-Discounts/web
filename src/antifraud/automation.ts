export interface ClientSignals {
  webdriver: boolean;
  driverArtifact: boolean;
  automationScore: number;
  fingerprint: string;
}

const DRIVER_GLOBALS = ['callPhantom', '_phantom', '__nightmare', 'domAutomation', 'domAutomationController'];
const DRIVER_PREFIXES = ['cdc_', '$cdc_', '__webdriver_', '__driver_', '__fxdriver_', '__selenium_', '__playwright', '__pwInitScripts'];
const DRIVER_DOM_ATTRIBUTES = ['webdriver', 'selenium', 'driver'];

let cached: ClientSignals | null = null;

function fnv1a(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function fingerprint(nav: Navigator): string {
  const screenSize = typeof screen === 'undefined' ? '' : `${screen.width}x${screen.height}x${screen.colorDepth}`;
  return fnv1a([
    nav.userAgent,
    nav.language ?? '',
    (nav.languages ?? []).join(','),
    String(nav.hardwareConcurrency ?? ''),
    screenSize,
    Intl.DateTimeFormat().resolvedOptions().timeZone ?? '',
  ].join('|'));
}

function softScore(nav: Navigator, scope: object): number {
  const userAgent = nav.userAgent ?? '';
  const chromium = userAgent.includes('Chrome') && !userAgent.includes('Edg') && !userAgent.includes('OPR');
  let score = 0;
  if (chromium && !('chrome' in scope)) score++;
  if ((nav.languages ?? []).length === 0) score++;
  if (chromium && nav.plugins && nav.plugins.length === 0) score++;
  if (/headless/i.test(userAgent)) score++;
  return score;
}

function isNativeFunction(candidate: unknown): boolean {
  if (typeof candidate !== 'function') return false;
  try {
    return Function.prototype.toString.call(candidate).includes('[native code]');
  } catch {
    return false;
  }
}

function webdriverPropertyTampered(nav: Navigator): boolean {
  if (Object.prototype.hasOwnProperty.call(nav, 'webdriver')) return true;
  const prototype = Object.getPrototypeOf(nav) as object | null;
  const descriptor = prototype ? Object.getOwnPropertyDescriptor(prototype, 'webdriver') : undefined;
  return !!descriptor && typeof descriptor.get === 'function' && !isNativeFunction(descriptor.get);
}

function hasDriverArtifact(scope: object): boolean {
  if (DRIVER_GLOBALS.some((name) => name in scope)) return true;
  return Object.getOwnPropertyNames(scope).some((key) => DRIVER_PREFIXES.some((prefix) => key.startsWith(prefix)));
}

function driverArtifact(nav: Navigator): boolean {
  if (webdriverPropertyTampered(nav)) return true;
  if (typeof window !== 'undefined' && hasDriverArtifact(window)) return true;
  if (typeof document === 'undefined') return false;
  if (hasDriverArtifact(document)) return true;
  const root = document.documentElement;
  return !!root && DRIVER_DOM_ATTRIBUTES.some((attribute) => root.hasAttribute(attribute));
}

export function clientSignals(): ClientSignals {
  if (cached) return cached;
  if (typeof navigator === 'undefined') return { webdriver: false, driverArtifact: false, automationScore: 0, fingerprint: '' };
  const scope: object = typeof window === 'undefined' ? {} : window;
  cached = {
    webdriver: navigator.webdriver === true,
    driverArtifact: driverArtifact(navigator),
    automationScore: softScore(navigator, scope),
    fingerprint: fingerprint(navigator),
  };
  return cached;
}

export function resetClientSignals() {
  cached = null;
}
