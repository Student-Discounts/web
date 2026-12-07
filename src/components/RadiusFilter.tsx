import { lazy, Suspense, useState, type CSSProperties } from 'react';
import type { SearchCenter, SearchFilters } from '@/api/search';
import { Label } from '@/components/ui/label';
import './RadiusFilter.css';

const RadiusCenterPicker = lazy(() => import('./RadiusCenterPicker'));
const RADIUS_STEP_METERS = 500;

export default function RadiusFilter({ filters, center, onCenterChange }: {
  filters: SearchFilters;
  center?: SearchCenter;
  onCenterChange: (center: SearchCenter) => void;
}) {
  const [radius, setRadius] = useState(filters.radiusMeters
    ? Math.max(RADIUS_STEP_METERS, Math.round(filters.radiusMeters / RADIUS_STEP_METERS) * RADIUS_STEP_METERS)
    : 0);
  const distance = radius === 0 ? 'Без ограничения' : radius < 1000
    ? `${radius} м`
    : `${(radius / 1000).toLocaleString('ru-RU', { maximumFractionDigits: 2 })} км`;

  return (
    <div className="col-span-full w-full max-w-xl space-y-3 border-t pt-4">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1">
          <Label htmlFor="search-radius">Радиус поиска</Label>
          <p id="search-radius-help" className="text-xs text-muted-foreground">От выбранной точки на карте</p>
        </div>
        <output htmlFor="search-radius" className="rounded-full bg-primary/10 px-3 py-1.5 text-sm font-semibold text-primary tabular-nums">{distance}</output>
      </div>
      <input
        id="search-radius"
        name="radiusMeters"
        type="range"
        min="0"
        max="50000"
        step={RADIUS_STEP_METERS}
        value={radius}
        aria-valuetext={distance}
        aria-describedby="search-radius-help"
        onChange={(event) => setRadius(Math.round(Number(event.target.value)))}
        className="radius-slider"
        style={{ '--radius-progress': `${radius / 500}%` } as CSSProperties}
      />
      <div className="flex justify-between text-xs text-muted-foreground"><span>Без ограничения</span><span>50 км</span></div>
      <Suspense fallback={<p className="text-xs text-muted-foreground">Загружаем выбор точки…</p>}>
        <RadiusCenterPicker center={center} onSelect={(point) => {
          onCenterChange(point);
          setRadius((value) => value || 3000);
        }} />
      </Suspense>
    </div>
  );
}
