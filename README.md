<div align="center">

<a href=".github/readme/brag.mp4">
  <img src=".github/readme/film.gif" alt="The IAESTE LC Karunya film: trainees on the campus steps under the headline Engineering careers, built across borders; the network in numbers; a student applying for an offer; postcards from Switzerland and Bolivia; Work. Experience. Discover." width="100%" />
</a>



<br />
<br />

<h1>IAESTE LC Karunya</h1>

<p><b>Engineering careers, built across borders.</b><br />
The website and members portal of IAESTE Local Committee Karunya, Coimbatore.</p>

<img alt="Astro 7" src="https://img.shields.io/badge/Astro-7-0f0f0e?style=flat-square&logo=astro&logoColor=f2f1ec" />
<img alt="Cloudflare Workers" src="https://img.shields.io/badge/Cloudflare-Workers%20·%20D1%20·%20KV-0b4ea2?style=flat-square&logo=cloudflare&logoColor=f2f1ec" />
<img alt="GSAP" src="https://img.shields.io/badge/Motion-GSAP-0f0f0e?style=flat-square&logo=greensock&logoColor=f2f1ec" />
<img alt="Node 22.23.4+" src="https://img.shields.io/badge/Node-%E2%89%A522.23.4-0b4ea2?style=flat-square&logo=nodedotjs&logoColor=f2f1ec" />

</div>

<br />

<img src=".github/readme/marquee.svg" alt="Work. Experience. Discover." width="100%" />

<br />

<sub>●&nbsp; 01 / 05 — MISSION</sub>

## Our mission is simple.

Give every Karunya student the chance to learn engineering where it is practised: in labs, plants and studios across the world. Then bring the world's students here, and look after them like family.

This repo is that mission as a website. It connects Karunya students with **paid technical internships in more than 80 countries**, welcomes international trainees to South India, and gives the committee a portal to run every offer from release to selection.

<br />

<sub>●&nbsp; 02 / 05 — IMPACT</sub>

## A small committee inside a very large network.

<table>
  <tr>
    <td width="33%" valign="top"><h1>80+</h1>countries in the IAESTE network, each exchanging internships with the others.</td>
    <td width="33%" valign="top"><h1>400k+</h1>exchanges completed across the network since the first trainees crossed borders.</td>
    <td width="33%" valign="top"><h1>2001</h1>the year LC Karunya started connecting Karunya students with internships abroad.</td>
  </tr>
</table>

<br />

<sub>●&nbsp; 03 / 05 — WHAT IT DOES</sub>

## Download, fill, upload.

<table>
  <tr>
    <td width="55%"><img src=".github/readme/apply-flow.gif" alt="A student picks an offer, uploads the Factsheet, Parent Undertaking Letter and marksheet, each passes its checks, and the application is received." /></td>
    <td valign="top">
      <b>Pick an offer.</b> Live IAESTE offers are listed with their deadline in India time.<br /><br />
      <b>Upload the forms.</b> Factsheet, Parent Undertaking Letter and last semester marksheet.<br /><br />
      <b>Checked on your device.</b> Every document is read and checked in the browser before anything is uploaded, so students see exactly what to fix.<br /><br />
      <b>Application received.</b> The committee reviews, selects, and exports the sheet.
    </td>
  </tr>
</table>

| | |
|---|---|
| **Public site** | Programs (Outgoing Internships, Incoming Trainees, Cultural Programme), live offers, impact, people, gallery, resources, and student stories told as postmarked postcards. |
| **Members portal** | Google sign-in limited to verified `@karunya.edu.in` accounts listed in the `members` table. Roles (`member`, `admin`, `outgoing`, `hr`, `super`) gate each portfolio. |
| **Admin** | CSV member import, role management, offer editing, early close or reopen with a new deadline, Select → export the sheet → delete the offer to free its storage. |
| **Document checks** | `src/lib/verify.ts` runs in the student's browser: offer number, the 3-page limit, one marks format, international languages only, and the PUL's country and duration. The server only checks type, size, duplicates and deadlines. |
| **Free-plan guard** | Uploads pause at 900 MB stored or 300 applications a day, files are capped at 2 MB, and deadlines get a 2-hour grace window. |
| **Motion** | GSAP ScrollTrigger + SplitText, booted on every view transition. Reduced-motion users get a static, fully readable page. |

<br />

<sub>●&nbsp; 04 / 05 — THE FILM</sub>

## Twenty-three seconds, across borders.

<table>
  <tr>
    <td width="50%"><img src=".github/readme/network.jpg" alt="The network: 80+ countries, 400k+ exchanges, founded 2001." /></td>
    <td width="50%"><img src=".github/readme/apply.jpg" alt="The apply form with every document passing its checks." /></td>
  </tr>
  <tr>
    <td width="50%"><img src=".github/readme/words.jpg" alt="Two student postcards stamped Switzerland and Bolivia beside a testimonial quote." /></td>
    <td width="50%"><img src=".github/readme/outro.jpg" alt="IAESTE LC Karunya. Work. Experience. Discover." /></td>
  </tr>
</table>

> *“It made me more disciplined. I learned that I could survive anywhere alone.”*
> <br /><sub>Outgoing trainee · Karunya → Switzerland</sub>

<br />

<sub>●&nbsp; 05 / 05 — RUN IT</sub>

## Get started.

```bash
npm install
npm run dev            # Astro dev server
npm run build          # production build to dist/
npm run db:local       # apply migrations/ to the local D1 database
npm run check:verify   # self-check for the Factsheet / PUL rules
npm run deploy         # build and wrangler deploy to Cloudflare Workers
```

Public pages are prerendered; `/offers` and `/portal` render on demand on Cloudflare Workers with **D1** (offers, applications, members, rate limits) and **KV** (uploaded documents).

Secrets live in `.env` locally and `wrangler secret put` in production: `PORTAL_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. Set `SITE_URL` at build time.

<details>
<summary><b>Project map</b></summary>
<br />

```text
src/
  data/        content: site, programs, people, gallery, news, stats, testimonials
  pages/       routes; programs/[slug], offers/, portal/ (apply, admin, auth)
  components/  Header, Footer, Postcard, BoardingPass, Marquee, Stats, ...
  layouts/     Layout.astro (view transitions + hover prefetch)
  motion/      GSAP layer: intro, reveal, scroll, hover, tokens
  lib/         auth, db, members, files, limit, verify (browser-only)
  styles/      global.css (one stylesheet)
migrations/    D1 schema, 0001 → 0007
public/        logos, downloads (Factsheet, PUL), testimonial videos
```

Edit content in `src/data/*.ts`, not in pages. Never import `verify.ts` from server code: it would pull the PDF reader into the Worker bundle.

</details>

<br />

<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/logo-light.png" />
  <img src=".github/readme/logo-ink.png" alt="IAESTE" width="56" />
</picture>

<sub><b>IAESTE LC KARUNYA</b> · Karunya Institute of Technology and Sciences, Coimbatore<br />
<a href="https://www.instagram.com/iaeste_karunya/">Instagram</a> · <a href="https://www.linkedin.com/company/iaeste-india-lc-karunya/">LinkedIn</a> · <a href="https://iaeste.org">IAESTE International</a> · <a href="mailto:admin.iaeste@karunya.edu.in">admin.iaeste@karunya.edu.in</a></sub>

<sub>Designed and built by <a href="https://github.com/roshanimmanuel792">Roshan Immanuel</a>.<br />
Film music: Sascha Ende, <a href="https://ende.app/en">ende.app</a> (<a href="https://ende.app/en/standard-license">CC BY 4.0</a>).</sub>

</div>
