import { packages, money } from '../app/site-data';
import { websiteOffers } from '../app/website-offers';

// Prices are read from the published offers, never accepted from the browser.
export function inquiryPrice(interest: string) {
  if (interest === 'nine-x') return 'Auf Anfrage';
  const offer = websiteOffers.find((p) => p.slug === interest);
  if (offer) return `${money(offer.price)} einmalig`;
  const pack = packages.find((p) => p.slug === interest);
  if (!pack) return 'Individuelles Angebot';
  const prefix = pack.suffix.includes('ab') ? 'Ab ' : '';
  return `${prefix}${money(pack.price)}${pack.suffix.includes('Monat') ? '/Monat' : ' einmalig'}`;
}
