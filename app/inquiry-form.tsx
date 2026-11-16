'use client';
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type SubmitEvent,
} from 'react';
import { ArrowRight, CheckCircle2, LoaderCircle, Mail } from 'lucide-react';
import {
  inquiryOptions,
  isValidInquiryPhone,
  normalizeInquiryInterest,
} from '../lib/inquiry-options';
import { inquiryPrice } from '../lib/inquiry-pricing';
import { taxNotice } from '../lib/business-identity';
import { markInquiryReceived } from '../lib/inquiry-status';
import './inquiry-form.css';

const mobileQuery = '(max-width: 800px)';
const subscribeMobile = (listener: () => void) => {
  const media = window.matchMedia(mobileQuery);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
};
const readMobile = () => window.matchMedia(mobileQuery).matches;
const serverMobile = () => false;

export function InquiryForm({
  initialInterest = '',
}: {
  initialInterest?: string;
}) {
  const initial = normalizeInquiryInterest(initialInterest);
  const [mode, setMode] = useState<'concrete' | 'advice' | ''>(
    initial === 'beratung' ? 'advice' : initial ? 'concrete' : '',
  );
  const [interest, setInterest] = useState(
    initial === 'beratung' ? '' : initial,
  );
  const [step, setStep] = useState(1);
  const [data, setData] = useState({
    name: '',
    email: '',
    phone: '',
    website: '',
    message: '',
    fax: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState('');
  const mobile = useSyncExternalStore(
    subscribeMobile,
    readMobile,
    serverMobile,
  );
  const [summaryOpen, setSummaryOpen] = useState<boolean | null>(null);
  const requestId = useRef('');
  const submitting = useRef(false);
  const started = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const focusTarget = useRef('');
  const [focusTick, setFocusTick] = useState(0);
  const selected = inquiryOptions.find(
    (o) =>
      o.value ===
      (mode === 'advice' ? 'beratung' : mode === 'concrete' ? interest : ''),
  );
  useEffect(() => {
    if (receipt) heading.current?.focus();
  }, [receipt]);
  useEffect(() => {
    if (!focusTick) return;
    document
      .getElementById(focusTarget.current || `inquiry-step-${step}`)
      ?.focus({ preventScroll: true });
    document
      .getElementById('anfrage')
      ?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [step, focusTick]);
  useEffect(() => {
    const restore = () => {
      const value = normalizeInquiryInterest(
        new URLSearchParams(location.search).get('interesse') || '',
      );
      setMode(value === 'beratung' ? 'advice' : value ? 'concrete' : '');
      setInterest(value === 'beratung' ? '' : value);
      requestId.current = '';
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  function changeInterest(nextMode: typeof mode, nextInterest = interest) {
    if (submitting.current) return;
    setMode(nextMode);
    setInterest(nextInterest);
    setError('');
    requestId.current = '';
    const url = new URL(window.location.href);
    url.searchParams.delete('paket');
    url.searchParams.delete('service');
    const value = nextMode === 'advice' ? 'beratung' : nextInterest;
    if (value) url.searchParams.set('interesse', value);
    else url.searchParams.delete('interesse');
    window.history.replaceState(
      window.history.state,
      '',
      url.pathname + url.search + url.hash,
    );
  }
  function goTo(next: number, field = '') {
    if (submitting.current) return;
    setStep(next);
    setError('');
    focusTarget.current = field;
    setFocusTick((n) => n + 1);
  }
  function invalid(next: number, field: string, message: string) {
    goTo(next, field);
    setError(message);
    return false;
  }
  function validInterest() {
    if (!mode)
      return invalid(1, 'inquiry-concrete', 'Bitte wähle eine Möglichkeit.');
    if (!selected)
      return invalid(
        1,
        'inquiry-interest',
        'Bitte wähle ein Paket oder eine Leistung.',
      );
    return true;
  }
  function validProject() {
    if (!data.website.trim()) return true;
    try {
      const value = data.website.trim();
      const url = new URL(value.includes('://') ? value : 'https://' + value);
      if (
        !['http:', 'https:'].includes(url.protocol) ||
        !url.hostname.includes('.') ||
        url.username ||
        url.password
      )
        throw new Error();
      return true;
    } catch {
      return invalid(
        2,
        'inquiry-website',
        'Bitte prüfe die Website-Adresse oder lass das optionale Feld frei.',
      );
    }
  }
  function update(key: keyof typeof data, value: string) {
    setData((previous) => ({ ...previous, [key]: value }));
    setError('');
    requestId.current = '';
    if (!started.current) {
      started.current = true;
      window.dispatchEvent(
        new CustomEvent('nine:lead-event', { detail: { event: 'form_start' } }),
      );
    }
  }
  async function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || !validInterest()) return;
    if (step === 1) {
      goTo(2);
      return;
    }
    if (!validProject()) return;
    if (step === 2) {
      goTo(3);
      return;
    }
    for (const key of ['name', 'email', 'phone'] as const) {
      const input = form.current?.elements.namedItem(key) as HTMLInputElement;
      const valid =
        input.checkValidity() &&
        data[key].trim() &&
        (key !== 'name' ||
          (data.name.trim().length >= 2 && !/[\r\n]/.test(data.name))) &&
        (key !== 'email' ||
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) &&
        (key !== 'phone' || isValidInquiryPhone(data.phone));
      if (!valid) {
        invalid(
          3,
          `inquiry-${key}`,
          key === 'phone'
            ? 'Bitte gib eine gültige Telefonnummer mit Vorwahl an.'
            : key === 'email'
              ? 'Bitte prüfe deine E-Mail-Adresse.'
              : 'Bitte ergänze deinen Namen.',
        );
        return;
      }
    }
    submitting.current = true;
    setBusy(true);
    setError('');
    requestId.current ||= crypto.randomUUID();
    const query = new URLSearchParams(window.location.search);
    const campaign = Object.fromEntries(
      [
        'utm_source',
        'utm_medium',
        'utm_campaign',
        'utm_content',
        'utm_term',
      ].map((key) => [key, (query.get(key) || '').slice(0, 160)]),
    );
    try {
      const response = await fetch('/api/website-anfrage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          interest: selected!.value,
          goal: selected!.goal,
          package: selected!.package,
          requestId: requestId.current,
          campaign,
        }),
        signal: AbortSignal.timeout(20000),
      });
      let result: {
        accepted?: boolean;
        id?: string;
        error?: string;
        field?: string;
      };
      try {
        result = await response.json();
      } catch {
        throw new Error(
          'Deine Anfrage konnte noch nicht bestätigt werden. Bitte versuche es erneut.',
        );
      }
      if (!response.ok || !result.accepted || !result.id) {
        if (result.field === 'website') {
          setStep(2);
          focusTarget.current = 'inquiry-website';
          setFocusTick((n) => n + 1);
        }
        throw new Error(
          result.error ||
            'Deine Anfrage konnte noch nicht gespeichert werden. Bitte versuche es erneut.',
        );
      }
      setReceipt(result.id);
      markInquiryReceived();
      window.dispatchEvent(
        new CustomEvent('nine:lead-event', {
          detail: {
            event: 'lead_received',
            event_id: result.id,
            package: selected!.package,
            interest: selected!.value,
            goal: selected!.goal,
          },
        }),
      );
    } catch (failure) {
      window.dispatchEvent(
        new CustomEvent('nine:lead-event', { detail: { event: 'form_error' } }),
      );
      setError(
        failure instanceof Error && failure.name === 'TimeoutError'
          ? 'Die Verbindung hat zu lange gebraucht. Deine Eingaben bleiben erhalten. Bitte versuche es erneut.'
          : failure instanceof TypeError
            ? 'Die Verbindung konnte nicht hergestellt werden. Deine Eingaben bleiben erhalten. Bitte versuche es erneut.'
            : failure instanceof Error
              ? failure.message
              : 'Deine Anfrage konnte noch nicht bestätigt werden. Bitte versuche es erneut.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  const summarySections = [
    {
      title: 'Interesse',
      target: 1,
      field: mode === 'concrete' ? 'inquiry-interest' : 'inquiry-concrete',
      value: selected?.label || 'Noch keine Auswahl',
      extra: selected ? inquiryPrice(selected.value) : '',
    },
    {
      title: 'Vorhaben',
      target: 2,
      field: 'inquiry-message',
      value: data.message.trim() || 'Noch keine Angaben',
    },
    {
      title: 'Website',
      target: 2,
      field: 'inquiry-website',
      value: data.website.trim() || 'Noch keine Angaben',
    },
    {
      title: 'Kontakt',
      target: 3,
      field: 'inquiry-name',
      value:
        [data.name.trim(), data.email.trim(), data.phone.trim()]
          .filter(Boolean)
          .join('\n') || 'Noch keine Angaben',
    },
  ];
  return (
    <section
      id="anfrage"
      className="inquiry-form inquiry-wizard"
      aria-label="Deine Projektanfrage"
    >
      {receipt ? (
        <div className="inquiry-receipt" aria-live="polite">
          <CheckCircle2 size={30} aria-hidden="true" />
          <h2 ref={heading} tabIndex={-1}>
            Danke für deine Anfrage.
          </h2>
          <p>
            Wir haben deine Angaben erhalten und melden uns persönlich bei dir.
          </p>
          <p className="inquiry-interest">
            Interesse: <strong>{selected?.label}</strong>
          </p>
          <a href="mailto:anfrage@nineai.de">
            <Mail size={17} aria-hidden="true" /> Kontakt aufnehmen
          </a>
        </div>
      ) : (
        <div className="inquiry-workspace">
          <div className="inquiry-main">
            <ol
              className="inquiry-steps"
              aria-label="Anfrage in drei Schritten"
            >
              {['Interesse', 'Vorhaben', 'Kontakt'].map((label, i) => (
                <li
                  key={label}
                  aria-current={step === i + 1 ? 'step' : undefined}
                  className={i + 1 < step ? 'is-complete' : ''}
                >
                  {i + 1}. {label}
                </li>
              ))}
            </ol>
            <form ref={form} onSubmit={submit} noValidate aria-busy={busy}>
              <fieldset disabled={busy}>
                <legend className="sr-only">Deine Anfrage</legend>
                <section hidden={step !== 1} aria-labelledby="inquiry-step-1">
                  <h2 id="inquiry-step-1" tabIndex={-1}>
                    Wie können wir dir helfen?
                  </h2>
                  <div
                    className="inquiry-choices"
                    role="radiogroup"
                    aria-label="Art der Anfrage"
                  >
                    <label className={mode === 'concrete' ? 'is-selected' : ''}>
                      <input
                        id="inquiry-concrete"
                        type="radio"
                        name="mode"
                        value="concrete"
                        checked={mode === 'concrete'}
                        onChange={() => changeInterest('concrete')}
                      />
                      Ich weiß schon, was ich brauche.
                    </label>
                    <label className={mode === 'advice' ? 'is-selected' : ''}>
                      <input
                        type="radio"
                        name="mode"
                        value="advice"
                        checked={mode === 'advice'}
                        onChange={() => changeInterest('advice')}
                      />
                      Ich brauche noch Beratung.
                    </label>
                  </div>
                  <label
                    hidden={mode !== 'concrete'}
                    htmlFor="inquiry-interest"
                  >
                    Paket oder Leistung
                    <select
                      id="inquiry-interest"
                      name="interest"
                      value={interest}
                      onChange={(e) =>
                        changeInterest('concrete', e.target.value)
                      }
                    >
                      <option value="">Bitte auswählen</option>
                      {(['Pakete', 'Leistungen'] as const).map((group) => (
                        <optgroup key={group} label={group}>
                          {inquiryOptions
                            .filter(
                              (o) =>
                                o.group === group && o.value !== 'beratung',
                            )
                            .map((o) => (
                              <option key={o.value} value={o.value}>
                                {o.label} · {inquiryPrice(o.value)}
                              </option>
                            ))}
                        </optgroup>
                      ))}
                    </select>
                  </label>
                  {selected && (
                    <p className="inquiry-price-note">
                      {selected.group === 'Pakete'
                        ? 'Basispreis für den beschriebenen Leistungsumfang. '
                        : ''}
                      Den endgültigen Preis legen wir nach gemeinsamer
                      Abstimmung im persönlichen Angebot fest. {taxNotice}
                    </p>
                  )}
                </section>
                <section hidden={step !== 2} aria-labelledby="inquiry-step-2">
                  <h2 id="inquiry-step-2" tabIndex={-1}>
                    Erzähl uns von deinem Vorhaben.
                  </h2>
                  <label htmlFor="inquiry-message">
                    Dein Vorhaben <span>(optional)</span>
                    <textarea
                      id="inquiry-message"
                      name="message"
                      rows={5}
                      maxLength={2000}
                      value={data.message}
                      onChange={(e) => update('message', e.target.value)}
                    />
                  </label>
                  <label htmlFor="inquiry-website">
                    Bestehende Website <span>(optional)</span>
                    <input
                      id="inquiry-website"
                      name="website"
                      autoComplete="url"
                      inputMode="url"
                      maxLength={300}
                      placeholder="dein-unternehmen.de"
                      value={data.website}
                      onChange={(e) => update('website', e.target.value)}
                    />
                  </label>
                </section>
                <section hidden={step !== 3} aria-labelledby="inquiry-step-3">
                  <h2 id="inquiry-step-3" tabIndex={-1}>
                    Wie können wir dich erreichen?
                  </h2>
                  <label htmlFor="inquiry-name">
                    Name <span>(erforderlich)</span>
                    <input
                      id="inquiry-name"
                      name="name"
                      autoComplete="name"
                      required
                      minLength={2}
                      maxLength={100}
                      value={data.name}
                      onChange={(e) => update('name', e.target.value)}
                    />
                  </label>
                  <label htmlFor="inquiry-email">
                    E-Mail-Adresse <span>(erforderlich)</span>
                    <input
                      id="inquiry-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      maxLength={200}
                      value={data.email}
                      onChange={(e) => update('email', e.target.value)}
                    />
                  </label>
                  <label htmlFor="inquiry-phone">
                    Telefonnummer <span>(erforderlich)</span>
                    <input
                      id="inquiry-phone"
                      name="phone"
                      type="tel"
                      autoComplete="tel"
                      required
                      minLength={6}
                      maxLength={40}
                      value={data.phone}
                      onChange={(e) => update('phone', e.target.value)}
                    />
                  </label>
                </section>
                <div hidden aria-hidden="true">
                  <label>
                    Fax
                    <input
                      name="fax"
                      autoComplete="off"
                      tabIndex={-1}
                      value={data.fax}
                      onChange={(e) => update('fax', e.target.value)}
                    />
                  </label>
                </div>
                {error && (
                  <p className="inquiry-error" role="alert">
                    {error}
                  </p>
                )}
                {step === 3 && (
                  <p className="inquiry-privacy">
                    Deine Anfrage ist unverbindlich. Es entsteht kein Vertrag
                    und keine Zahlungspflicht. Informationen zur Verarbeitung
                    deiner Daten findest du in unserer{' '}
                    <a
                      href="/datenschutz"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Datenschutzerklärung
                    </a>
                    .
                  </p>
                )}
                <div className="inquiry-actions">
                  {step > 1 && (
                    <button
                      type="button"
                      className="c-button inquiry-back"
                      onClick={() => goTo(step - 1)}
                    >
                      Zurück
                    </button>
                  )}
                  <button
                    type="submit"
                    className="c-button c-button-blue"
                    disabled={busy}
                  >
                    {busy ? (
                      <>
                        <LoaderCircle
                          className="inquiry-loading"
                          size={18}
                          aria-hidden="true"
                        />{' '}
                        Wird gesendet …
                      </>
                    ) : (
                      <>
                        {step === 3 ? 'Anfrage senden' : 'Weiter'}{' '}
                        <ArrowRight size={18} aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>
              </fieldset>
            </form>
            <noscript>
              <p>
                Für das Formular wird JavaScript benötigt. Du kannst uns unter{' '}
                <a href="mailto:anfrage@nineai.de">anfrage@nineai.de</a>{' '}
                erreichen.
              </p>
            </noscript>
          </div>
          <aside
            className="inquiry-summary"
            aria-label="Zusammenfassung deiner Anfrage"
          >
            <details
              open={summaryOpen ?? !mobile}
              className="inquiry-summary-details"
            >
              <summary
                onClick={(event) => {
                  event.preventDefault();
                  setSummaryOpen(!(summaryOpen ?? !mobile));
                }}
              >
                Deine Anfrage
              </summary>
              <div className="inquiry-summary-content">
                {summarySections.map((item) => (
                  <section key={item.title}>
                    <div className="inquiry-summary-heading">
                      <h3>{item.title}</h3>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => goTo(item.target, item.field)}
                        aria-label={`${item.title} ändern`}
                      >
                        Ändern
                      </button>
                    </div>
                    <p>{item.value}</p>
                    {item.extra && (
                      <strong className="inquiry-summary-price">
                        {item.extra}
                      </strong>
                    )}
                  </section>
                ))}
                <p className="inquiry-summary-note">
                  Wir prüfen deine Anfrage und melden uns persönlich bei dir.
                  Die angezeigten Preise dienen zur Orientierung. Den genauen
                  Leistungsumfang und den endgültigen Preis stimmen wir nach
                  der Beratung mit dir ab.
                </p>
              </div>
            </details>
          </aside>
        </div>
      )}
    </section>
  );
}
