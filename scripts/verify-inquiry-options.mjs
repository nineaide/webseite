import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

// Execute the real shared TypeScript modules without an extra test dependency.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('.') && context.parentURL) {
      const url = new URL(specifier + '.ts', context.parentURL);
      if (existsSync(url)) return { url: url.href, shortCircuit: true };
    }
    return next(specifier, context);
  },
  load(url, context, next) {
    if (url.endsWith('.ts'))
      return {
        format: 'module',
        shortCircuit: true,
        source: ts.transpileModule(readFileSync(fileURLToPath(url), 'utf8'), {
          compilerOptions: {
            module: ts.ModuleKind.ESNext,
            target: ts.ScriptTarget.ES2022,
          },
        }).outputText,
      };
    return next(url, context);
  },
});
const {
  normalizeInquiryInterest,
  resolveInquiryQuery,
  inquiryHref,
  inquiryHrefForPath,
  inquiryOptions,
} = await import('../lib/inquiry-options.ts');
const { inquiryPrice } = await import('../lib/inquiry-pricing.ts');
const { validateLead, LeadFieldError } = await import('../lib/lead-input.ts');
assert.equal(resolveInquiryQuery({}), '', 'General entry has no preselection');
for (const [old, current] of Object.entries({
  unsicher: 'nine-x',
  allgemein: 'beratung',
  'Noch unklar': 'beratung',
  Website: 'website',
  Plattform: 'webapp',
  relaunch: 'website-ueberarbeiten',
  'KI & Automation': 'automation',
  Growth: 'ads',
})) {
  assert.equal(normalizeInquiryInterest(old), current);
  assert.equal(resolveInquiryQuery({ service: old }), current);
}
assert.equal(normalizeInquiryInterest('unknown'), '');
assert.equal(
  resolveInquiryQuery({ interesse: 'crm', paket: 'nine-growth' }),
  'crm',
);
assert.equal(
  resolveInquiryQuery({ paket: 'nine-growth', service: 'crm' }),
  'nine-growth',
);
assert.equal(
  inquiryHref('nine-launch', { utm_source: 'test', email: 'private' }),
  '/projekt-starten?interesse=nine-launch&utm_source=test',
);
assert.equal(inquiryHrefForPath('/projekt-starten'), '#anfrage');
assert.equal(
  inquiryHrefForPath('/plattformen-web-apps/kundenportale'),
  '/projekt-starten?interesse=crm',
);
for (const [value, price] of Object.entries({
  'nine-start': '1.990 € einmalig',
  'nine-launch': '6.900 € einmalig',
  'nine-growth': '12.900 € einmalig',
  'nine-x': 'Auf Anfrage',
  'nine-scale': 'Ab 1.490 €/Monat',
  'platform-discovery': '2.900 € einmalig',
  'custom-platform': 'Ab 30.000 € einmalig',
  crm: 'Individuelles Angebot',
})) {
  assert.equal(inquiryPrice(value).replaceAll('\u00a0', ' '), price);
}
const base = {
  requestId: crypto.randomUUID(),
  name: 'Lokaler Test',
  email: 'test@example.test',
  phone: '+49 170 1234567',
  message: 'Mein Vorhaben',
  website: 'example.test',
  fax: '',
};
for (const option of inquiryOptions) {
  const lead = validateLead({
    ...base,
    interest: option.value,
    price: 1,
    goal: 'tampered',
    package: 'tampered',
  });
  assert.equal(lead.goal, option.goal);
  assert.equal(lead.package, option.package);
  assert.ok(lead.message.includes(`(${option.value})`));
  assert.ok(lead.message.includes(inquiryPrice(option.value)));
  assert.ok(lead.message.endsWith(base.message));
}
assert.equal(validateLead({ ...base, interest: 'beratung' }).goal, 'beratung');
assert.equal(validateLead({ ...base, interest: 'nine-x' }).package, 'nine-x');
assert.notEqual(
  validateLead({ ...base, interest: 'beratung' }).message,
  validateLead({ ...base, interest: 'nine-x' }).message,
);
assert.throws(() => validateLead({ ...base, interest: 'fake' }));
assert.throws(() => validateLead({ ...base, interest: 'crm', phone: '' }));
assert.throws(() => validateLead({ ...base, interest: 'crm', fax: 'spam' }));
assert.throws(() =>
  validateLead({ ...base, interest: 'crm', website: 'javascript:alert(1)' }),
);
assert.throws(
  () => validateLead({ ...base, interest: 'crm', website: 'keine website' }),
  error => error instanceof LeadFieldError && error.field === 'website',
  'Website errors identify the field so the wizard can return to step 2',
);
assert.equal(
  validateLead({ ...base, goal: 'individuell', package: 'unsicher' }).message,
  base.message,
  'Legacy requests retain their payload',
);
const contact = validateLead({
  ...base,
  kind: 'contact',
  firstName: 'Kontakt',
  lastName: 'Test',
  phone: '',
  callback: false,
});
assert.equal(contact.goal, 'kontakt');
assert.equal(contact.package, 'kein');
assert.ok(!contact.message.includes('Preisorientierung'));
console.log(
  'PASS: canonical interests, legacy aliases, shared prices, server-derived snapshots, consultation vs Nine X and unchanged contact validation.',
);
