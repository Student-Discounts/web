// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RiskAssessmentPanel } from './RiskAssessmentPanel';

const assessment = {
  id: 'a', submissionId: 's', versionId: 'v', versionNo: 2, authorId: 'u', score: 63, band: 'HIGH', partial: true,
  rulesVersion: 'risk-rules-v1', assessedAt: '2026-12-24T10:00:00Z',
  factors: [
    { factor: 'DUPLICATES', contribution: 0, maxContribution: 25, availability: 'UNAVAILABLE', rules: [] },
    { factor: 'CONDITIONS', contribution: 20, maxContribution: 20, availability: 'AVAILABLE', rules: [{ code: 'PERCENT_OUT_OF_RANGE', points: 20, offerIndex: 0, detail: null }] },
  ],
};
const profile = {
  subjectType: 'USER', subjectId: 'u', score: 90, band: 'HIGH', confirmed: true, lastScore: 90, peakScore: 95, events: 12,
  reasons: { WEBDRIVER: 4 }, activity: { PAGE_VIEW: 12 }, firstSeenAt: null, lastSeenAt: null,
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function render(fetcher: typeof fetch) {
  vi.stubGlobal('fetch', fetcher);
  await act(async () => {
    root.render(createElement(RiskAssessmentPanel, { submissionId: 's', versionId: 'v', authorId: 'u' }));
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

function route(responses: Record<string, Response>): typeof fetch {
  return vi.fn<typeof fetch>(async (input) => {
    const url = String(input);
    const key = Object.keys(responses).find((part) => url.includes(part));
    return key ? responses[key].clone() : new Response(null, { status: 500 });
  });
}

describe('RiskAssessmentPanel', () => {
  it('explains the score with factors, rules and author activity', async () => {
    const fetcher = route({ '/assessments/s?versionId=v': Response.json(assessment), '/bot-scores/users/u': Response.json(profile) });
    await render(fetcher);

    const text = container.textContent ?? '';
    expect(text).toContain('63');
    expect(text).toContain('Высокий риск');
    expect(text).toContain('Оценка неполная');
    expect(text).toContain('не проверено: сервис недоступен');
    expect(text).toContain('Процент скидки вне диапазона 1–100 (скидка №1)');
    expect(text).toContain('автоматизация подтверждена');
    expect(text).toContain('Браузер под управлением WebDriver (4)');
  });

  it('tells the moderator when the assessment is not ready yet', async () => {
    const missing = Response.json({ code: 'ASSESSMENT_NOT_FOUND' }, { status: 404, headers: { 'Content-Type': 'application/problem+json' } });
    const unseen = Response.json({ code: 'SUBJECT_NOT_OBSERVED' }, { status: 404, headers: { 'Content-Type': 'application/problem+json' } });
    await render(route({ '/assessments/': missing, '/bot-scores/': unseen }));

    const text = container.textContent ?? '';
    expect(text).toContain('Оценка этой версии ещё не готова');
    expect(text).toContain('Активность автора на сайте ещё не наблюдалась');
  });
});
