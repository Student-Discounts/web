import { ApiError } from '@/api/http';
import { formatDate } from '@/api/messages';
import { getRiskAssessment, getUserBotProfile, type BotProfile, type RiskAssessment, type RiskBand } from '@/api/antifraud';
import { ErrorBox, Spinner } from '@/components/ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  availabilityLabels, botBandLabels, botReasonLabel, riskBandHints, riskBandLabels, riskFactorLabels, ruleLabel,
} from '@/components/risk-labels';
import { useRead } from '@/lib/requests';

const bandVariant: Record<RiskBand, 'secondary' | 'outline' | 'destructive'> = {
  LOW: 'secondary',
  MEDIUM: 'outline',
  HIGH: 'destructive',
};

function notFound(error: unknown) {
  return error instanceof ApiError && error.status === 404;
}

export function RiskAssessmentPanel({ submissionId, versionId, authorId }: {
  submissionId: string;
  versionId: string | null;
  authorId: string | null;
}) {
  const assessment = useRead((signal) => getRiskAssessment(submissionId, versionId, signal), `${submissionId}:${versionId ?? ''}`);
  return (
    <Card aria-labelledby="risk-title">
      <CardHeader><CardTitle id="risk-title">Оценка риска</CardTitle></CardHeader>
      <CardContent className="space-y-4 text-sm">
        {assessment.loading ? <Spinner /> : notFound(assessment.error) ? (
          <div className="space-y-2">
            <p className="text-muted-foreground">Оценка этой версии ещё не готова. Решение принимается вручную в любом случае.</p>
            <Button variant="outline" onClick={assessment.reload}>Проверить снова</Button>
          </div>
        ) : assessment.error ? (
          <div className="space-y-2">
            <p className="text-muted-foreground">Оценка риска недоступна.</p>
            <ErrorBox error={assessment.error} />
            <Button variant="outline" onClick={assessment.reload}>Повторить</Button>
          </div>
        ) : assessment.data ? <AssessmentDetails assessment={assessment.data} /> : null}
        {authorId && <AuthorActivity authorId={authorId} />}
      </CardContent>
    </Card>
  );
}

function AssessmentDetails({ assessment }: { assessment: RiskAssessment }) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-3xl font-semibold" aria-label={`Балл риска ${assessment.score} из 100`}>{assessment.score}<span className="text-base text-muted-foreground"> / 100</span></span>
        <Badge variant={bandVariant[assessment.band]}>{riskBandLabels[assessment.band]}</Badge>
        {assessment.partial && <Badge variant="outline">Оценка неполная</Badge>}
      </div>
      <p className="text-muted-foreground">{riskBandHints[assessment.band]} Балл не доказывает нарушение и не заменяет решение модератора.</p>
      <ul className="space-y-2">
        {assessment.factors.map((factor) => {
          const availability = availabilityLabels[factor.availability];
          return (
            <li key={factor.factor} className="rounded-md border p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-medium">{riskFactorLabels[factor.factor]}</span>
                <span className="tabular-nums">{factor.contribution} из {factor.maxContribution}</span>
              </div>
              {availability && <p className="text-muted-foreground">{availability}</p>}
              {factor.rules.length > 0 && (
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-muted-foreground">
                  {factor.rules.map((rule, index) => <li key={`${rule.code}:${index}`}>{ruleLabel(rule)}{rule.detail ? ` — ${rule.detail}` : ''}</li>)}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-muted-foreground">Версия №{assessment.versionNo} · правила {assessment.rulesVersion} · {formatDate(assessment.assessedAt)}</p>
    </div>
  );
}

function AuthorActivity({ authorId }: { authorId: string }) {
  const profile = useRead((signal) => getUserBotProfile(authorId, signal), authorId);
  if (profile.loading) return null;
  if (notFound(profile.error)) return <p className="text-muted-foreground">Активность автора на сайте ещё не наблюдалась.</p>;
  if (profile.error || !profile.data) return null;
  return <AuthorProfile profile={profile.data} />;
}

function AuthorProfile({ profile }: { profile: BotProfile }) {
  const reasons = Object.entries(profile.reasons).sort(([, a], [, b]) => b - a);
  return (
    <section className="space-y-1 border-t pt-3" aria-labelledby="author-activity-title">
      <h3 id="author-activity-title" className="font-medium">Активность автора</h3>
      <p>
        {botBandLabels[profile.band]} · балл {profile.score}
        {profile.confirmed ? ' · автоматизация подтверждена' : ''} · событий {profile.events}
      </p>
      {reasons.length > 0 && <p className="text-muted-foreground">{reasons.map(([code, count]) => `${botReasonLabel(code)} (${count})`).join(', ')}</p>}
    </section>
  );
}
