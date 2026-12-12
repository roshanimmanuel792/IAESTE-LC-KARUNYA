# Offer stipend / living / accommodation / hours

> **For agentic workers:** Use executing-plans. Checkbox steps below.

**Goal:** Store and autofill stipend, cost of living, accommodation, and working hours on student offers.

**Architecture:** Four optional TEXT columns on `offers`; Admin form + Clairic/OCR parse; show on public offer facts when non-empty.

**Tech Stack:** Astro, D1, Workers AI Clairic, existing `offerForm.ts` verify.

**Spec:** Free-text fields (keep currency as printed). Same pass as brainstorming approval.

## Tasks

- [x] Migration `0023_offer_money_and_hours.sql` + `Offer` type
- [x] `offerForm` parse/verify + Clairic fields + Admin save/UI autofill
- [x] Public `/offers/[id]` facts + `check:verify` + migrate local/remote + deploy
