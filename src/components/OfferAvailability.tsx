import { CalendarDays, Clock3 } from 'lucide-react';
import { formatValidity } from '@/api/catalog';
import type { SearchPlace } from '@/api/search';
import { formatScheduleDays } from '@/lib/schedule';

type Offer = SearchPlace['offers'][number];

export default function OfferAvailability({ offer }: { offer: Offer }) {
  const schedule = offer.schedule ?? [];
  if (!offer.validFrom && !offer.validUntil && schedule.length === 0) return null;

  return (
    <div className="space-y-2.5 text-xs">
      {(offer.validFrom || offer.validUntil) && (
        <p className="flex items-start gap-2 text-muted-foreground">
          <CalendarDays className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          <span>{formatValidity(offer.validFrom, offer.validUntil)}</span>
        </p>
      )}
      {schedule.length > 0 && (
        <div className="space-y-2">
          <p className="flex items-center gap-2 text-muted-foreground">
            <Clock3 className="size-3.5 shrink-0" aria-hidden="true" />
            Расписание · местное время
          </p>
          <dl className="space-y-1.5">
            {schedule.map((group, index) => (
              <div key={index} className="flex items-baseline justify-between gap-3 rounded-md bg-background/70 px-2.5 py-1.5">
                <dt className="shrink-0 font-medium">{formatScheduleDays(group.daysOfWeek)}</dt>
                <dd className="text-right leading-relaxed tabular-nums">
                  {group.intervals.map((interval) =>
                    `${interval.timeFrom.slice(0, 5)}–${interval.timeUntil.slice(0, 5)}`,
                  ).join(', ')}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </div>
  );
}
