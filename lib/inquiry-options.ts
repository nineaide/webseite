export type InquiryOption = {
  value: string;
  label: string;
  goal: string;
  package: string;
  group: 'Pakete' | 'Leistungen';
};

export const inquiryOptions: InquiryOption[] = [
  {
    value: 'nine-start',
    label: 'Nine Start',
    goal: 'neu',
    package: 'nine-start',
    group: 'Pakete',
  },
  {
    value: 'nine-launch',
    label: 'Nine Launch',
    goal: 'neu',
    package: 'nine-launch',
    group: 'Pakete',
  },
  {
    value: 'nine-growth',
    label: 'Nine Growth',
    goal: 'neu',
    package: 'nine-growth',
    group: 'Pakete',
  },
  {
    value: 'nine-x',
    label: 'Nine X',
    goal: 'individuell',
    package: 'nine-x',
    group: 'Pakete',
  },
  {
    value: 'platform-discovery',
    label: 'Platform Discovery',
    goal: 'plattform',
    package: 'platform-discovery',
    group: 'Pakete',
  },
  {
    value: 'custom-platform',
    label: 'Custom Platform',
    goal: 'plattform',
    package: 'custom-platform',
    group: 'Pakete',
  },
  {
    value: 'nine-scale',
    label: 'Nine Scale',
    goal: 'ads',
    package: 'nine-scale',
    group: 'Pakete',
  },
  {
    value: 'automation-sprint',
    label: 'Automation Sprint',
    goal: 'automation',
    package: 'automation-sprint',
    group: 'Pakete',
  },
  {
    value: 'website',
    label: 'Neue Website',
    goal: 'neu',
    package: 'unsicher',
    group: 'Leistungen',
  },
  {
    value: 'website-ueberarbeiten',
    label: 'Bestehende Website überarbeiten',
    goal: 'relaunch',
    package: 'unsicher',
    group: 'Leistungen',
  },
  {
    value: 'webapp',
    label: 'Web-App oder Buchungsplattform',
    goal: 'plattform',
    package: 'unsicher',
    group: 'Leistungen',
  },
  {
    value: 'crm',
    label: 'CRM oder Backoffice',
    goal: 'crm',
    package: 'unsicher',
    group: 'Leistungen',
  },
  {
    value: 'automation',
    label: 'KI und Automatisierung',
    goal: 'automation',
    package: 'unsicher',
    group: 'Leistungen',
  },
  {
    value: 'ads',
    label: 'Google Ads und Betreuung',
    goal: 'ads',
    package: 'unsicher',
    group: 'Leistungen',
  },
  {
    value: 'beratung',
    label: 'Beratung gewünscht',
    goal: 'beratung',
    package: 'unsicher',
    group: 'Leistungen',
  },
];

// Retain all published identifiers while using one vocabulary for new links.
export function normalizeInquiryInterest(value = '') {
  const aliases: Record<string, string> = {
    unsicher: 'nine-x',
    'nine-x-individuell': 'nine-x',
    allgemein: 'beratung',
    'noch unklar': 'beratung',
    relaunch: 'website-ueberarbeiten',
    'website-optimieren': 'website-ueberarbeiten',
    'website-neu': 'website',
    plattform: 'webapp',
    'ki & automation': 'automation',
    growth: 'ads',
  };
  const input = value.trim().toLowerCase();
  const interest = aliases[input] ?? input;
  return inquiryOptions.some((option) => option.value === interest)
    ? interest
    : '';
}
export type InquiryQuery = Record<string, string | string[] | undefined>;
const single = (value: string | string[] | undefined) =>
  typeof value === 'string' ? value : '';
export function resolveInquiryQuery(query: InquiryQuery) {
  return (
    normalizeInquiryInterest(single(query.interesse)) ||
    normalizeInquiryInterest(single(query.paket)) ||
    normalizeInquiryInterest(single(query.service))
  );
}
export function resolveInquiryInterest(packageValue = '', service = '') {
  return (
    normalizeInquiryInterest(packageValue) || normalizeInquiryInterest(service)
  );
}
export function inquiryHref(interest = '', query: InquiryQuery = {}) {
  const params = new URLSearchParams();
  const normalized = normalizeInquiryInterest(interest);
  if (normalized) params.set('interesse', normalized);
  for (const key of [
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_content',
    'utm_term',
  ]) {
    const value = single(query[key]);
    if (value) params.set(key, value.slice(0, 160));
  }
  return '/projekt-starten' + (params.size ? '?' + params.toString() : '');
}
export function isValidInquiryPhone(phone: string) {
  const value = phone.trim();
  const digits = value.replace(/\D/g, '');
  return (
    /^[+()\d ./-]+$/.test(value) && digits.length >= 6 && digits.length <= 20
  );
}

export function inquiryHrefForPath(path: string) {
  const service = path.startsWith('/ki-automation')
    ? 'automation'
    : path.startsWith('/google-ads-growth')
      ? 'ads'
      : path.startsWith('/plattformen-web-apps/kundenportale')
        ? 'crm'
        : path.startsWith('/plattformen-web-apps')
          ? 'webapp'
          : path.startsWith('/websites') || path === '/website-erstellen-lassen'
            ? 'website'
            : '';
  return path === '/projekt-starten' ? '#anfrage' : inquiryHref(service);
}
