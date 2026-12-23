type MapsSdk = typeof import('@yandex/ymaps3-types');
let failedSdk: MapsSdk | undefined;
let pending: Promise<MapsSdk> | undefined;

export function loadMaps(): Promise<MapsSdk> {
  if (pending) return pending;
  const key = import.meta.env.VITE_YANDEX_MAPS_API_KEY?.trim();
  if (!key) return Promise.reject(new Error('missing-key'));

  pending = new Promise<MapsSdk>((resolve, reject) => {
    const script = document.createElement('script');
    const timer = window.setTimeout(() => fail('timeout'), 10_000);
    function cleanup() {
      window.clearTimeout(timer);
      script.onload = script.onerror = null;
    }
    function fail(reason: string) {
      cleanup();
      if (typeof ymaps3 !== 'undefined') failedSdk = ymaps3;
      script.remove();
      reject(new Error(reason));
    }
    function ready() {
      if (typeof ymaps3 === 'undefined' || !ymaps3.ready) return fail('missing-sdk');
      const sdk = ymaps3;
      sdk.ready.then(() => {
        cleanup();
        failedSdk = undefined;
        resolve(sdk);
      }, () => fail('sdk-ready'));
    }

    if (typeof ymaps3 !== 'undefined' && ymaps3 !== failedSdk) return ready();
    script.async = true;
    script.referrerPolicy = 'strict-origin-when-cross-origin';
    script.onload = ready;
    script.onerror = () => fail('network');
    script.src = 'https://api-maps.yandex.ru/v3/?' + new URLSearchParams({ apikey: key, lang: 'ru_RU' });
    document.head.append(script);
  }).catch((error) => {
    pending = undefined;
    throw error;
  });
  return pending;
}
