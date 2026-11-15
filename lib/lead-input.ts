/* oxlint-disable no-control-regex */
// Reject control characters in untrusted form input before storage or email.
import { inquiryOptions, isValidInquiryPhone } from './inquiry-options';
import { inquiryPrice } from './inquiry-pricing';
export const leadGoals = [
  'neu',
  'relaunch',
  'anfragen',
  'plattform',
  'crm',
  'automation',
  'ads',
  'individuell',
  'beratung',
] as const;
export const leadPackages = [
  'nine-start',
  'nine-launch',
  'nine-growth',
  'unsicher',
  'nine-x',
  'platform-discovery',
  'custom-platform',
  'nine-scale',
  'automation-sprint',
] as const;
export const leadRecipient = 'anfrage@nineai.de';
export class LeadFieldError extends Error {
  constructor(
    message: string,
    public readonly field: 'website',
  ) {
    super(message);
  }
}
export type WebsiteLead = {
  requestId: string;
  goal: string;
  package: string;
  name: string;
  email: string;
  website: string;
  phone: string;
  message: string;
  campaign: Record<string, string>;
};

export function validateLead(input: unknown): WebsiteLead {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('Die Anfrage ist unvollständig.');
  const body = input as Record<string, unknown>;
  const field = (key: string, max: number, required = false) => {
    if (body[key] !== undefined && typeof body[key] !== 'string')
      throw new Error('Bitte prüfe deine Eingaben.');
    const value = ((body[key] || '') as string).trim();
    if (
      (required && !value) ||
      value.length > max ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)
    )
      throw new Error('Bitte prüfe deine Eingaben.');
    return value;
  };
  if (field('fax', 200))
    throw new Error(
      'Die Anfrage konnte nicht verarbeitet werden. Bitte schreibe uns direkt.',
    );
  const requestId = field('requestId', 36, true);
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      requestId,
    )
  )
    throw new Error('Bitte lade das Formular neu und versuche es noch einmal.');
  const contact = body.kind === 'contact';
  const interest = contact ? '' : field('interest', 40);
  const selected = inquiryOptions.find((option) => option.value === interest);
  if (!contact && body.interest !== undefined && !selected)
    throw new Error('Bitte wähle Beratung, ein Paket oder eine Leistung.');
  // New clients send a canonical interest. Legacy clients retain their fields.
  const goal = contact
    ? 'kontakt'
    : (selected?.goal ?? field('goal', 20, true));
  const selectedPackage = contact
    ? 'kein'
    : (selected?.package ?? field('package', 30, true));
  if (
    !contact &&
    (!(leadGoals as readonly string[]).includes(goal) ||
      !(leadPackages as readonly string[]).includes(selectedPackage))
  )
    throw new Error(
      'Bitte wähle dein Vorhaben und den passenden Einstieg aus.',
    );
  if (contact && typeof body.callback !== 'boolean')
    throw new Error('Bitte prüfe deinen Rückrufwunsch.');
  const name = contact
    ? `${field('firstName', 49, true)} ${field('lastName', 49, true)}`
    : field('name', 100, true);
  const phone = field('phone', 40, !contact || body.callback === true);
  if ((!contact || phone) && !isValidInquiryPhone(phone))
    throw new Error('Bitte gib eine gültige Telefonnummer mit Vorwahl an.');
  const email = field('email', 200, true).toLowerCase();
  if (name.length < 2 || /[\r\n]/.test(name))
    throw new Error('Bitte ergänze deinen Namen.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error('Bitte prüfe deine E-Mail-Adresse.');
  let website = field('website', 300);
  if (website) {
    try {
      const parsed = new URL(
        website.includes('://') ? website : 'https://' + website,
      );
      if (
        !['https:', 'http:'].includes(parsed.protocol) ||
        !parsed.hostname.includes('.') ||
        parsed.username ||
        parsed.password
      )
        throw new Error();
      website = parsed.href;
    } catch {
      throw new LeadFieldError(
        'Bitte prüfe die Website-Adresse oder lass das optionale Feld frei.',
        'website',
      );
    }
  }
  const campaign: Record<string, string> = {};
  const campaignInput =
    body.campaign && typeof body.campaign === 'object'
      ? (body.campaign as Record<string, unknown>)
      : {};
  for (const key of [
    'utm_source',
    'utm_medium',
    'utm_campaign',
    'utm_content',
    'utm_term',
  ]) {
    if (typeof campaignInput[key] === 'string')
      campaign[key] = campaignInput[key]
        .replace(/[\u0000-\u001f]/g, '')
        .slice(0, 160);
  }
  let message = field('message', 2000, contact);
  if (selected) {
    // Store a server-derived snapshot in the existing lead and notification.
    // This preserves the stated interest and price without a parallel store.
    message = [
      `Interesse: ${selected.label} (${selected.value})`,
      `Preisorientierung: ${inquiryPrice(selected.value)}`,
      'Unverbindliche Anfrage. Endgültiger Umfang und Preis nach persönlicher Abstimmung.',
      '',
      message,
    ].join('\n');
  }
  if (contact) {
    const company = field('company', 150);
    if (/[\r\n]/.test(company)) throw new Error('Bitte prüfe den Firmennamen.');
    // Keep contact details in the existing message column and mail body.
    // No package selection or database migration is needed for general questions.
    message = [
      'Allgemeine Kontaktanfrage',
      `Firma: ${company || 'Nicht angegeben'}`,
      `Rückruf gewünscht: ${body.callback ? 'Ja' : 'Nein'}`,
      '',
      message,
    ].join('\n');
  }
  return {
    requestId,
    goal,
    package: selectedPackage,
    name,
    email,
    website,
    phone,
    message,
    campaign,
  };
}
