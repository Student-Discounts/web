import type { BotBand, FactorAvailability, RiskBand, RiskFactor, TriggeredRule } from '@/api/antifraud';

export const riskBandLabels: Record<RiskBand, string> = {
  LOW: 'Низкий риск',
  MEDIUM: 'Средний риск',
  HIGH: 'Высокий риск',
};

export const riskBandHints: Record<RiskBand, string> = {
  LOW: 'Обычная проверка условий, адреса и подтверждений.',
  MEDIUM: 'Расширенная проверка совпадений, истории автора и доказательств.',
  HIGH: 'Приоритетная ручная проверка, при необходимости эскалация.',
};

export const riskFactorLabels: Record<RiskFactor, string> = {
  DUPLICATES: 'Возможные дубликаты',
  CONDITIONS: 'Достоверность условий',
  EVIDENCE: 'Подтверждения',
  AUTHOR_HISTORY: 'История автора',
  ACTUALITY: 'Актуальность',
  BEHAVIOUR: 'Поведенческие аномалии',
};

export const availabilityLabels: Record<FactorAvailability, string | null> = {
  AVAILABLE: null,
  PARTIAL: 'проверено частично',
  UNAVAILABLE: 'не проверено: сервис недоступен',
};

const ruleLabels: Record<string, string> = {
  SAME_ADDRESS: 'В каталоге есть место с тем же адресом',
  SIMILAR_NAME_NEARBY: 'Рядом есть место с похожим названием',
  SIMILAR_NAME: 'Есть место с похожим названием',
  NEARBY: 'Рядом уже есть опубликованное место',
  SIMILAR_OFFER: 'Похожие условия уже опубликованы',
  PERCENT_OUT_OF_RANGE: 'Процент скидки вне диапазона 1–100',
  PERCENT_IMPLAUSIBLE: 'Неправдоподобно большой процент скидки',
  VALUE_MISSING: 'Не указан размер скидки',
  CONDITIONS_TOO_SHORT: 'Слишком короткое описание условий',
  CONTACTS_IN_CONDITIONS: 'В условиях есть контакты или ссылки',
  SHOUTING: 'Текст набран заглавными или с «!!!»',
  NO_SOURCE_OR_PROOF: 'Нет ни источника, ни подтверждения',
  SOURCE_WITHOUT_LINK: 'Источник без ссылки',
  LINK_SHORTENER: 'Ссылка через сокращатель',
  PLAIN_HTTP_LINK: 'Ссылка без HTTPS',
  NO_PHOTO: 'Нет фотографии',
  REJECTED_BEFORE: 'У автора есть отклонённые заявки',
  ALREADY_EXPIRED: 'Срок действия уже истёк',
  INVERTED_PERIOD: 'Дата начала позже даты окончания',
  EXPIRES_SOON: 'Срок истекает в ближайшие дни',
  STARTS_FAR_AHEAD: 'Начало действия больше чем через полгода',
  SUBMISSION_BURST: 'Много заявок от автора за час',
  CONTENT_COPIED: 'Такое же содержание присылали другие авторы',
  AUTHOR_BOT_SCORE: 'Активность автора похожа на автоматическую',
  AUTHOR_AUTOMATION_CONFIRMED: 'Подтверждена автоматизация в браузере автора',
};

export function ruleLabel(rule: TriggeredRule): string {
  const label = ruleLabels[rule.code] ?? rule.code;
  const offer = rule.offerIndex == null ? '' : ` (скидка №${rule.offerIndex + 1})`;
  return `${label}${offer}`;
}

export const botBandLabels: Record<BotBand, string> = {
  CLEAN: 'Признаков автоматизации нет',
  SUSPICIOUS: 'Есть подозрительные признаки',
  BOT: 'Похоже на автоматизацию',
  HIGH: 'Почти наверняка автоматизация',
};

const botReasonLabels: Record<string, string> = {
  KNOWN_AUTOMATION: 'Известный бот или скрипт',
  HEADLESS_BROWSER: 'Безголовый браузер',
  WEBDRIVER: 'Браузер под управлением WebDriver',
  DRIVER_ARTIFACT: 'Следы инструментов автоматизации',
  SOFT_AUTOMATION: 'Косвенные признаки автоматизации',
  TOKEN_FORGED: 'Поддельный токен посетителя',
  TOKEN_MISSING: 'Запросы без токена посетителя',
  HEADER_INCONSISTENCY: 'Неполные заголовки браузера',
  HIGH_VELOCITY: 'Слишком частые действия',
  IP_REPUTATION: 'Плохая репутация адреса',
  DECOY: 'Переход по скрытой ссылке-ловушке',
};

export function botReasonLabel(code: string): string {
  return botReasonLabels[code] ?? code;
}
