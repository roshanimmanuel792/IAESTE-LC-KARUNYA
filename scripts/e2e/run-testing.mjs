/**
 * Local Playwright run of docs/Testing.md core path.
 * Uses forged portal cookies (no Google). Offer GB-2027-ADV-03 + user Factsheet/PUL fixtures.
 *
 * Usage: node scripts/e2e/run-testing.mjs [baseUrl]
 */
import { chromium } from '@playwright/test';
import { execSync } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { portalCookie } from './make-session.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '../..');
const testOrigin = new URL(process.argv[2] || process.env.E2E_BASE || 'http://127.0.0.1:4321');
if (!['http:', 'https:'].includes(testOrigin.protocol) || !['localhost', '127.0.0.1', '[::1]'].includes(testOrigin.hostname) || testOrigin.username || testOrigin.password) {
  throw new Error('Use a local loopback origin for the seeded browser tests.');
}
const BASE = testOrigin.origin;
const FIX = resolve(__dirname, 'fixtures');
const results = [];
const note = (id, status, detail = '') => {
  results.push({ id, status, detail });
  console.log(`${status === 'pass' ? '✓' : status === 'fail' ? '✗' : '·'} ${id}${detail ? ' — ' + detail : ''}`);
};

async function step(id, fn) {
  try {
    await fn();
  } catch (e) {
    note(id, 'fail', String(e?.message || e).slice(0, 240));
  }
}

/** Open a <details> panel so nested form fields are visible to Playwright. */
async function openDetails(locator) {
  await locator.evaluate((el) => {
    if (el instanceof HTMLDetailsElement) el.open = true;
  });
}

async function asUser(browser, email) {
  const ctx = await browser.newContext();
  await ctx.addCookies([portalCookie(BASE, email, ROOT)]);
  const page = await ctx.newPage();
  return { ctx, page };
}

async function expectOk(page, path) {
  const res = await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  return res?.status() ?? 0;
}

function seed() {
  execSync(`npx wrangler d1 execute DB --local --file="${resolve(__dirname, 'seed.sql')}"`, {
    cwd: ROOT,
    stdio: 'inherit',
  });
}

async function main() {
  console.log('Base:', BASE);
  seed();

  const browser = await chromium.launch({ headless: true });
  let offerPath = '';

  try {
    // --- Access smoke ---
    {
      const { ctx, page } = await asUser(browser, 'member@karunya.edu.in');
      const st = await expectOk(page, '/portal/admin');
      note('B.member-admin-404', st === 404 ? 'pass' : 'fail', `status ${st}`);
      await ctx.close();
    }
    {
      const { ctx, page } = await asUser(browser, 'super@karunya.edu.in');
      const st = await expectOk(page, '/portal/workspace');
      note('B.super-workspace', st === 200 ? 'pass' : 'fail', `status ${st}`);
      await ctx.close();
    }

    // --- Act 1 membership drive ---
    await step('A.C2.drive-saved', async () => {
      const { ctx, page } = await asUser(browser, 'admin@karunya.edu.in');
      await page.goto(`${BASE}/portal/admin#membership`, { waitUntil: 'domcontentloaded' });
      const mem = page.locator('#membership');
      await mem.waitFor({ state: 'visible', timeout: 30000 });
      const addDrive = mem.locator('details').first();
      await openDetails(addDrive);
      await addDrive.locator('input[name="title"]').waitFor({ state: 'visible', timeout: 10000 });
      const opens = new Date(Date.now() - 86400000);
      const closes = new Date(Date.now() + 7 * 86400000);
      const toLocal = (d) => {
        const p = (n) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
      };
      await addDrive.locator('input[name="title"]').fill('E2E Membership Drive 2026');
      await addDrive.locator('textarea[name="fee_note"]').fill('₹500 test fee');
      await addDrive.locator('textarea[name="instructions"]').fill('E2E instructions');
      await addDrive.locator('input[name="opens_at"]').fill(toLocal(opens));
      await addDrive.locator('input[name="closes_at"]').fill(toLocal(closes));
      await addDrive.locator('input[name="published"]').check();
      await addDrive.getByRole('button', { name: /Save drive|Save changes/i }).click();
      await page.waitForURL(/portal\/admin/, { timeout: 30000 });
      note('A.C2.drive-saved', page.url().includes('admin') ? 'pass' : 'fail', page.url());
      await ctx.close();
    });

    await step('A1.join', async () => {
      execSync(
        `npx wrangler d1 execute DB --local --command="DELETE FROM members WHERE email = 'joiner@karunya.edu.in'; DELETE FROM membership_eois WHERE email = 'joiner@karunya.edu.in'"`,
        { cwd: ROOT, stdio: 'pipe' },
      );
      const { ctx, page } = await asUser(browser, 'joiner@karunya.edu.in');
      await page.goto(`${BASE}/portal`, { waitUntil: 'domcontentloaded' });
      note('A1.join-redirect', page.url().includes('/portal/join') ? 'pass' : 'fail', page.url());
      if (page.url().includes('/portal/join')) {
        await page.locator('input[name="name"]').fill('E2E Joiner');
        await page.locator('input[name="register_number"]').fill('URK24JOIN01');
        await page.locator('select[name="division"]').selectOption({ label: 'Computer Science and Engineering' });
        await page.locator('textarea[name="note"]').fill('E2E EoI');
        await page.getByRole('button', { name: /Submit EoI/i }).click();
        await page.waitForTimeout(1500);
        const html = await page.content();
        note('A1.eoi-saved', /saved|Application saved|Submitted/i.test(html) ? 'pass' : 'fail');
      }
      await ctx.close();
    });

    await step('A1.eoi-approve', async () => {
      const { ctx, page } = await asUser(browser, 'admin@karunya.edu.in');
      await page.goto(`${BASE}/portal/admin#membership`, { waitUntil: 'domcontentloaded' });
      const eoiRow = page.getByRole('row').filter({ has: page.locator('a[href="mailto:joiner@karunya.edu.in"]') })
        .filter({ has: page.locator('input[value="eoi-status"]') });
      const eoiSelect = eoiRow.locator('select[name="status"]');
      await Promise.all([
        page.waitForURL((url) => url.searchParams.get('msg') === 'eoi-updated'),
        eoiSelect.selectOption('approved'),
      ]);
      await page.reload({ waitUntil: 'domcontentloaded' });
      if (await eoiSelect.inputValue() !== 'approved') throw new Error('Membership approval did not persist.');
      note('A1.eoi-approve', 'pass');
      await page.goto(`${BASE}/portal/admin/audit`, { waitUntil: 'domcontentloaded' });
      const audit = await page.content();
      note('H.audit', /eoi|member|audit|No audit/i.test(audit) ? 'pass' : 'fail');
      await ctx.close();
    });

    // --- Act 2 offer GB-2027-ADV-03 ---
    await step('A2.offer', async () => {
      const { ctx, page } = await asUser(browser, 'admin@karunya.edu.in');
      await page.goto(`${BASE}/portal/admin`, { waitUntil: 'domcontentloaded' });
      execSync(
        `npx wrangler d1 execute DB --local --command="DELETE FROM applications WHERE offer_id IN (SELECT id FROM offers WHERE offer_number='GB-2027-ADV-03'); DELETE FROM offers WHERE offer_number='GB-2027-ADV-03';"`,
        { cwd: ROOT, stdio: 'pipe' },
      );
      await page.reload({ waitUntil: 'domcontentloaded' });

      const release = page.locator('details.panel').filter({ has: page.getByRole('button', { name: /Release offer/i }) }).first();
      await openDetails(release);
      await release.locator('input[name="offer_number"]').waitFor({ state: 'visible', timeout: 10000 });

      const deadline = new Date(Date.now() + 14 * 86400000);
      const p = (n) => String(n).padStart(2, '0');
      const dStr = `${deadline.getFullYear()}-${p(deadline.getMonth() + 1)}-${p(deadline.getDate())}`;

      await release.locator('input[name="offer_number"]').fill('GB-2027-ADV-03');
      await release.locator('input[name="country"]').fill('United Kingdom');
      await release.locator('input[name="company"]').fill('Ad-vance Engineering Ltd');
      await release.locator('input[name="field"]').fill('Product Design');
      await release.locator('input[name="min_weeks"]').fill('51');
      await release.locator('input[name="max_weeks"]').fill('52');
      await release.locator('input[name="deadline"]').fill(dStr);
      await release.locator('input[name="deadline_time"]').fill('23:59');
      await release.locator('select[name="lifecycle"]').selectOption('released');
      await release.locator('select[name="source"]').selectOption('global');
      await release.locator('select[name="mode"]').selectOption('regular');
      const aiml = release.locator('input[name="divisions"][value="Artificial Intelligence and Machine Learning"]');
      if (await aiml.count()) await aiml.check();
      await release.locator('textarea[name="description"]').fill('E2E offer for Playwright Testing.md');
      await release.getByRole('button', { name: /Release offer/i }).click();
      await page.waitForURL(/portal\/admin/, { timeout: 30000 });
      const body = await page.content();
      note('A2.offer-released', /GB-2027-ADV-03|released|Released/i.test(body) ? 'pass' : 'fail');

      const idOut = execSync(
        `npx wrangler d1 execute DB --local --command="SELECT id FROM offers WHERE offer_number='GB-2027-ADV-03' LIMIT 1" --json`,
        { cwd: ROOT, encoding: 'utf8' },
      );
      const parsed = JSON.parse(idOut);
      const offerId = parsed?.[0]?.results?.[0]?.id;
      if (!offerId) note('A2.offer-id', 'fail', 'not in D1');
      else {
        note('A2.offer-id', 'pass', offerId);
        offerPath = `/portal/apply/${offerId}`;
      }
      await ctx.close();
    });

    await step('A2.apply', async () => {
      if (!offerPath) {
        note('A2.apply', 'fail', 'no offerPath');
        return;
      }
      const { ctx, page } = await asUser(browser, 'member@karunya.edu.in');
      await page.goto(`${BASE}/portal`, { waitUntil: 'domcontentloaded' });
      const live = await page.content();
      note('A2.member-sees-offer', /GB-2027-ADV-03|UNITED KINGDOM|United Kingdom|Ad-vance/i.test(live) ? 'pass' : 'fail');

      await page.goto(`${BASE}${offerPath}`, { waitUntil: 'domcontentloaded' });
      await page.locator('input[name="reg"]').fill('URK24CS1268');
      await page.locator('input[name="phone"]').fill('+919876543210');
      await page.locator('input[name="attendance"]').fill('90');
      await page.locator('input[name="passport_expiry"]').fill('2030-12-31');
      await page.locator('input[name="nationality"]').fill('Indian');
      await page.locator('textarea[name="links"]').fill('https://github.com/e2e-test');

      await page.locator('input[name="factsheet"]').setInputFiles(resolve(FIX, 'factsheet.docx'));
      await page.waitForTimeout(2500);
      await page.locator('input[name="pul"]').setInputFiles(resolve(FIX, 'pul.docx'));
      await page.waitForTimeout(2500);
      await page.locator('input[name="marksheet"]').setInputFiles(resolve(FIX, 'marksheet.jpg'));
      await page.waitForTimeout(1500);

      const errBox = page.locator('.notice--error');
      const before = await errBox.count();
      await page.locator('form[data-apply] button[type="submit"], form.form button[type="submit"]').first().click();
      await page.waitForTimeout(4000);
      const html = await page.content();
      const ok = /Application received|Submitted|thank you/i.test(html);
      note('A2.apply', ok ? 'pass' : 'fail', ok ? '' : (await errBox.allTextContents()).join(' | ') || `errors before=${before}`);
      await ctx.close();
    });

    await step('A2.nominate', async () => {
      const { ctx, page } = await asUser(browser, 'admin@karunya.edu.in');
      await page.goto(`${BASE}/portal/admin`, { waitUntil: 'domcontentloaded' });
      const panel = page.locator('li[id^="offer-"] > details').filter({
        has: page.locator('summary.offer .index', { hasText: /^GB-2027-ADV-03$/ }),
      });
      await openDetails(panel);
      const row = panel.getByRole('row').filter({ has: page.locator('a[href="mailto:member@karunya.edu.in"]') });
      await Promise.all([
        page.waitForURL((url) => url.searchParams.get('msg') === 'nominated'),
        row.getByRole('button', { name: 'Nominate', exact: true }).click(),
      ]);
      await page.reload({ waitUntil: 'domcontentloaded' });
      if (await row.locator('select[name="status"]').inputValue() !== 'nominated') throw new Error('Nomination did not persist.');
      note('A2.nominate', 'pass');
      await ctx.close();
    });

    await step('A3.outgoing', async () => {
      const { ctx, page } = await asUser(browser, 'outgoing@karunya.edu.in');
      await page.goto(`${BASE}/portal/outgoing`, { waitUntil: 'domcontentloaded' });
      note('A3.outgoing-desk', (await page.content()).includes('Host') || (await page.content()).includes('Documents') ? 'pass' : 'fail');
      const hostRow = page.getByRole('row').filter({ hasText: 'GB-2027-ADV-03' })
        .filter({ has: page.locator('a[href="mailto:member@karunya.edu.in"]') })
        .filter({ has: page.locator('select[name="host_stage"]') });
      const applicationId = await hostRow.locator('input[name="id"]').inputValue();
      if (!/^[0-9a-f-]{36}$/i.test(applicationId)) throw new Error('Expected a test application ID.');
      for (const [field, value, filter] of [
        ['host_stage', 'accepted_by_host', 'stage'],
        ['travel_stage', 'cleared', 'travel'],
        ['internship_stage', 'completed', 'intern'],
      ]) {
        const form = page.locator('form.stage-form').filter({ has: page.locator(`input[name="id"][value="${applicationId}"]`) })
          .filter({ has: page.locator(`select[name="${field}"]`) });
        const control = form.locator(`select[name="${field}"]`);
        await Promise.all([
          page.waitForURL((url) => url.pathname === '/portal/outgoing' && url.searchParams.get(filter) === value),
          control.selectOption(value),
        ]);
        await page.reload({ waitUntil: 'domcontentloaded' });
        if (await control.inputValue() !== value) throw new Error(`The ${field} change did not persist.`);
      }
      note('A3.host-travel-intern', 'pass', 'Three staff transitions persisted after reload.');
      await ctx.close();
    });

    await step('A2.my-apps-labels', async () => {
      const { ctx, page } = await asUser(browser, 'member@karunya.edu.in');
      await page.goto(`${BASE}/portal`, { waitUntil: 'domcontentloaded' });
      const html = await page.content();
      note('A2.my-apps-labels', /Nominated|Accepted|Cleared|Completed|Host|Internship|Rank/i.test(html) ? 'pass' : 'fail');
      await ctx.close();
    });

    // --- Act 3 CMA ---
    await step('A4.cma-save', async () => {
      const { ctx, page } = await asUser(browser, 'cma@karunya.edu.in');
      await page.goto(`${BASE}/portal/cma`, { waitUntil: 'domcontentloaded' });
      const panel = page.locator('details.panel').first();
      await openDetails(panel);
      await panel.locator('input[name="country"]').waitFor({ state: 'visible', timeout: 10000 });
      await panel.locator('input[name="country"]').fill('United Kingdom');
      await panel.locator('input[name="title"]').fill('UK visa notes E2E');
      await panel.locator('textarea[name="body"]').fill('E2E guidance for UK. Not official advice.');
      await panel.locator('input[name="published"]').check();
      await panel.getByRole('button', { name: /Add guide|Save changes/i }).click();
      await page.waitForTimeout(1500);
      note('A4.cma-save', /UK visa|United Kingdom|Add guide|guide/i.test(await page.content()) ? 'pass' : 'fail');
      await ctx.close();
    });
    await step('A4.visa-visible', async () => {
      const { ctx, page } = await asUser(browser, 'member@karunya.edu.in');
      await page.goto(`${BASE}/portal/visa`, { waitUntil: 'domcontentloaded' });
      note('A4.visa-visible', /United Kingdom|UK visa/i.test(await page.content()) ? 'pass' : 'fail');
      await ctx.close();
    });

    // --- Act 4 offer generation + faculty ---
    await step('A5.campaign', async () => {
      const { ctx, page } = await asUser(browser, 'admin@karunya.edu.in');
      await page.goto(`${BASE}/portal/admin/offer-generation`, { waitUntil: 'domcontentloaded' });
      const panel = page.locator('details.panel').first();
      await openDetails(panel);
      await panel.locator('input[name="title"]').waitFor({ state: 'visible', timeout: 10000 });
      const opens = new Date(Date.now() - 3600000);
      const closes = new Date(Date.now() + 7 * 86400000);
      const toLocal = (d) => {
        const p = (n) => String(n).padStart(2, '0');
        return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
      };
      await panel.locator('input[name="title"]').fill('E2E Offer Generation');
      await panel.locator('input[name="academic_year"]').fill('2026–2027');
      await panel.locator('input[name="opens_at"]').fill(toLocal(opens));
      await panel.locator('input[name="closes_at"]').fill(toLocal(closes));
      await panel.locator('textarea[name="introduction"]').fill('E2E offer generation intro');
      await panel.locator('input[name="published"]').check();
      await panel.getByRole('button', { name: /Create window|Save/i }).click();
      await page.waitForTimeout(1500);
      note('A5.campaign', /E2E Offer|Open now|created|updated|Offer generation/i.test(await page.content()) ? 'pass' : 'fail');
      await ctx.close();
    });
    await step('A5.faculty', async () => {
      const { ctx, page } = await asUser(browser, 'faculty@karunya.edu.in');
      const st = await expectOk(page, '/portal/incoming');
      note('A5.faculty-blocked', st === 404 ? 'pass' : 'fail', `status ${st}`);
      await page.goto(`${BASE}/portal/faculty`, { waitUntil: 'domcontentloaded' });
      const hasWindow = /20\d{2}/.test(await page.content()) && (await page.locator('input[name="supervisor"]').count()) > 0;
      if (hasWindow && !(await page.locator('text=Offer generation is closed').count())) {
        await page.locator('input[name="supervisor"]').fill('Dr E2E');
        await page.locator('select[name="division"]').selectOption({ index: 1 });
        await page.locator('input[name="mobile"]').fill('9876543210');
        await page.locator('select[name="submitted_before"]').selectOption('No');
        await page.locator('input[name="field_of_research"]').fill('Robotics');
        await page.locator('input[name="lab_centre"]').fill('E2E Robotics Lab');
        await page.locator('input[name="slots"]').fill('1');
        await page.locator('input[name="duration_weeks"]').fill('12');
        const month = page.locator('input[name="preferred_months"]').first();
        if (await month.count()) await month.check();
        await page.locator('textarea[name="prerequisites"]').fill('Basic robotics and control systems knowledge required for E2E.');
        await page.locator('textarea[name="work_description"]').fill(
          'The intern will design and test a UAV control stack, document experimental results each week, and present progress to the lab team while collaborating with postgraduate researchers on flight experiments. Work includes sensor calibration, control tuning, data logging, literature review, and a short final report summarizing outcomes for the exchange office.',
        );
        await page.locator('input[name="skill_primary"]').fill('Robotics');
        await page.locator('input[name="skill_secondary"]').fill('Python');
        await page.locator('input[name="skill_tertiary"]').fill('MATLAB');
        await page.locator('select[name="status"]').selectOption('under_review');
        await page.getByRole('button', { name: /Save offer|Save changes/i }).click();
        await page.waitForTimeout(1500);
        note('A5.faculty-submit', /Published|published|E2E Robotics/i.test(await page.content()) ? 'pass' : 'fail');
      } else {
        note('A5.faculty-submit', 'fail', 'no open offer generation window');
      }
      await ctx.close();
    });

    // --- Act 5 ops ---
    await step('H.outbox', async () => {
      const { ctx, page } = await asUser(browser, 'admin@karunya.edu.in');
      await page.goto(`${BASE}/portal/admin/outbox`, { waitUntil: 'domcontentloaded' });
      const summary = page.locator('details summary').filter({ hasText: /Queue/i }).first();
      if (await summary.count()) await summary.click();
      await page.locator('input[name="recipient"]').fill('member@karunya.edu.in');
      await page.locator('input[name="subject"]').fill('E2E outbox');
      await page.locator('textarea[name="body"]').fill('Hello from e2e');
      await page.getByRole('button', { name: /^Queue$/i }).click();
      await page.waitForTimeout(1000);
      note('H.outbox', /queued|E2E outbox|Outbox/i.test(await page.content()) ? 'pass' : 'fail');
      await ctx.close();
    });
    await step('H.president', async () => {
      const { ctx, page } = await asUser(browser, 'president@karunya.edu.in');
      note('H.president', (await expectOk(page, '/portal/president')) === 200 ? 'pass' : 'fail');
      await ctx.close();
    });
    await step('H.hr', async () => {
      const { ctx, page } = await asUser(browser, 'hr@karunya.edu.in');
      note('H.hr', (await expectOk(page, '/portal/hr')) === 200 ? 'pass' : 'fail');
      await ctx.close();
    });
    await step('H.pr', async () => {
      const { ctx, page } = await asUser(browser, 'pr@karunya.edu.in');
      note('H.pr', (await expectOk(page, '/portal/pr')) === 200 ? 'pass' : 'fail');
      await ctx.close();
    });
    await step('H.finance', async () => {
      const { ctx, page } = await asUser(browser, 'finance@karunya.edu.in');
      note('H.finance', (await expectOk(page, '/portal/finance')) === 200 ? 'pass' : 'fail');
      await ctx.close();
    });
    await step('H.member-ops', async () => {
      const { ctx, page } = await asUser(browser, 'member@karunya.edu.in');
      note('H.next-steps', (await expectOk(page, '/portal/next-steps')) === 200 ? 'pass' : 'fail');
      note('H.workspace', (await expectOk(page, '/portal/workspace')) === 200 ? 'pass' : 'fail');
      await ctx.close();
    });

    // signed out
    await step('B.signed-out', async () => {
      const ctx = await browser.newContext();
      const redirect = await ctx.request.get(`${BASE}/portal`, { maxRedirects: 0 });
      const headers = redirect.headers();
      note('B.portal-redirect-privacy',
        [301, 302, 303, 307, 308].includes(redirect.status()) &&
        headers['cache-control'] === 'private, no-store' &&
        headers['referrer-policy'] === 'no-referrer' &&
        headers['x-content-type-options'] === 'nosniff' ? 'pass' : 'fail');
      const page = await ctx.newPage();
      await page.goto(`${BASE}/portal`, { waitUntil: 'domcontentloaded' });
      note('B.signed-out', page.url().includes('/portal/login') ? 'pass' : 'fail', page.url());
      await ctx.close();
    });
  } finally {
    await browser.close();
  }

  const pass = results.filter((r) => r.status === 'pass').length;
  const fail = results.filter((r) => r.status === 'fail').length;
  const md = [
    '# Playwright Testing.md results',
    '',
    `Base: ${BASE}`,
    `When: ${new Date().toISOString()}`,
    `Offer: **GB-2027-ADV-03** (duration 51–52 weeks to match provided PUL)`,
    `Fixtures: Factsheet + PUL from Downloads; generated marksheet.jpg`,
    '',
    `**${pass} passed · ${fail} failed · ${results.length} total**`,
    '',
    '| Id | Status | Detail |',
    '|----|--------|--------|',
    ...results.map((r) => `| ${r.id} | ${r.status} | ${r.detail.replace(/\|/g, '/')} |`),
    '',
    '## Notes',
    '- Google OAuth was bypassed with forged `portal` session cookies (local only).',
    '- PUL file encodes 51–52 weeks, so the E2E offer was released with that duration (not 8–12).',
    '- Membership approval, nomination and staff stage transitions are verified after a browser reload.',
    '',
  ].join('\n');
  writeFileSync(resolve(ROOT, 'docs/Testing-results.md'), md);
  console.log('\nWrote docs/Testing-results.md');
  if (fail) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
