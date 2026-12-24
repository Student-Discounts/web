import { api } from '@/api/http';
import { query } from '@/lib/requests';

export type RiskFactor = 'DUPLICATES' | 'CONDITIONS' | 'EVIDENCE' | 'AUTHOR_HISTORY' | 'ACTUALITY' | 'BEHAVIOUR';
export type RiskBand = 'LOW' | 'MEDIUM' | 'HIGH';
export type FactorAvailability = 'AVAILABLE' | 'PARTIAL' | 'UNAVAILABLE';

export interface TriggeredRule {
  code: string;
  points: number;
  offerIndex: number | null;
  detail: string | null;
}

export interface FactorResult {
  factor: RiskFactor;
  contribution: number;
  maxContribution: number;
  availability: FactorAvailability;
  rules: TriggeredRule[];
}

export interface RiskAssessment {
  id: string;
  submissionId: string;
  versionId: string;
  versionNo: number;
  authorId: string;
  score: number;
  band: RiskBand;
  partial: boolean;
  rulesVersion: string;
  factors: FactorResult[];
  assessedAt: string;
}

export type BotBand = 'CLEAN' | 'SUSPICIOUS' | 'BOT' | 'HIGH';

export interface BotProfile {
  subjectType: 'USER' | 'VISITOR';
  subjectId: string;
  score: number;
  band: BotBand;
  confirmed: boolean;
  lastScore: number;
  peakScore: number;
  events: number;
  reasons: Record<string, number>;
  activity: Record<string, number>;
  firstSeenAt: string | null;
  lastSeenAt: string | null;
}

const moderation = '/api/v1/antifraud/moderation';

export function getRiskAssessment(submissionId: string, versionId: string | null, signal?: AbortSignal) {
  return api<RiskAssessment>('GET', `${moderation}/assessments/${encodeURIComponent(submissionId)}${query({ versionId })}`, undefined, { signal });
}

export function getUserBotProfile(userId: string, signal?: AbortSignal) {
  return api<BotProfile>('GET', `${moderation}/bot-scores/users/${encodeURIComponent(userId)}`, undefined, { signal });
}

export function getSuspiciousUsers(minScore: number, signal?: AbortSignal) {
  return api<{ items: BotProfile[] }>('GET', `${moderation}/bot-scores${query({ subjectType: 'USER', minScore, limit: 50 })}`, undefined, { signal });
}
