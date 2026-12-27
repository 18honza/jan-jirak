# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
Delegated: Astro (static output) with TypeScript, plus three.js where 3D is needed. Chosen because the site is mostly text with one interactive idea, ships as plain files, and deploys to Cloudflare without a server.

## Users
Recruiters and hiring managers in Czechia (inferred: often in Ostrava, Brno, Prague, or remote) filling junior business analyst and data analyst roles. They arrive from a CV, LinkedIn or an application email, often on a phone or between other candidates, and decide within a minute whether to invite Jan to talk. Secondary (inferred): analysts and developers on the hiring team who open the projects.

## Product Purpose
Jan Jirák is 20, studies applied informatics in Ostrava and wants his first full job as a business or data analyst. The site must make him memorable and credible, then make it easy to email him, call him, open his LinkedIn, or download his CV. Success is an interview invitation. Secondary (Jan, 27 December 2026): it should also bring paid website and app projects.

## Positioning
A computer science student who has already run client work in his own agency, and who practises analysis on questions he actually cares about: his own investments and a vending machine business he is exploring with a friend.

## Capabilities and Constraints
- Language: English. Locale: Czech place and school names keep their diacritics.
- Hosted on Cloudflare as static files. No domain yet: the site URL must be one setting.
- No contact form, no accounts, no cookies, no server code.
- Cloudflare Web Analytics, cookie-free, enabled later by one token setting. Until then no analytics script loads.
- Fonts and all assets self-hosted. No third-party requests except the optional analytics.
- Pages: home, privacy notice, legal notice, 404. Jan has no trade licence (IČO), so he is a private person. He builds websites, web apps, mobile apps and desktop apps, and is open to projects. Do not call him a company or freelancer with a licence, and do not state prices, terms or guarantees. The analyst role stays the main message.
- Playful, but the key facts (who, what role he wants, where, how to contact him) must be readable within seconds.

## Facts (only these may be used)
- Jan Jirák, 20, Ostrava, Czech Republic. Email honzajirak18@gmail.com. Phone +420 730 811 665. LinkedIn https://www.linkedin.com/in/jan-jirak-134535270. GitHub https://github.com/18honza
- Looking for: business analyst or data analyst, first full job. Availability, salary and work mode are unknown: do not state them.
- Agency: co-founder and marketing director of a marketing agency in Ostrava, 2025-2026, now closed. NEVER name it and never link it. Work: client engagements from scoping requirements to reporting results; performance advertising, social media management and web development; market and competitor analysis turned into recommendations; AI tools including Claude Code used to speed up delivery.
- Operational and client-facing roles, Ostrava region, 2023-present: logistics and pop-up retail with Kilpi's event team at sporting events; restaurants, bars and a hotel. Month-long basic training with the Czech Armed Forces, 2024.
- Education: Ostravská univerzita, Bc. Applied Informatics (Aplikovaná informatika), 2025-2028, in progress, expected June 2028. Střední škola informačních technologií, Ostrava, Computer Networks (Počítačové sítě), maturita, 2021-2025; foundations in Python, C# and web development.
- Certifications: Business Analyst in SQL Associate, DataCamp, in progress. Agents and Workflows, OpenAI Academy, July 2026. AI Fluency: Framework & Foundations, Anthropic. Python 101 for Data Science, IBM / CognitiveClass.ai, February 2025.
- Skills: SQL (intermediate: joins, aggregation, subqueries), Excel data modelling, Python, market and competitor analysis, AI tooling.
- Languages: Czech native, English professional working proficiency.
- Interests: mountaineering, motorsport, investing (equities, options, futures).

### Projects
1. **Vending machine database** (July 2026). https://github.com/18honza/Vending-Machine-Business-Database. Data model and SQL practice around a business he is exploring with a friend: vending machines with energy drinks in high schools. Six tables: Locations, Machines, Suppliers, Products, Restocks, Sales. SAMPLE DATA for one school year, 20 Sep 2025 to 20 Jun 2026, 116 sales rows and 116 restock rows, 3 schools, 3 machines, 6 products. His design decisions: dropped a many-to-many supplier table because it solved a problem he did not have; named cost and price separately so margins stay clear; concluded that at two people and a handful of machines a spreadsheet would do the job. Claude was used as a tutor and helped draft the write-up. Real database at `.design-crew/source/vending.db`, diagram at `.design-crew/source/vm-uml.png`.
   - Revenue by product (CZK, units): Gorilla Energy Mango 18816, 448; Reign Total Body Fuel 18270, 315; Ghost Energy Sour Patch 18205, 331; Prime Energy Ice Pop 17380, 316; Celsius Sparkling Orange 16300, 326; Nocco BCAA Punch 6768, 141. Total 95739 CZK, 1877 units.
   - Revenue by month (CZK): Sep 6529, Oct 10218, Nov 11102, Dec 8563, Jan 10631, Feb 10712, Mar 10370, Apr 9052, May 9244, Jun 9318.
   - Average price / cost (CZK): Ghost 55/32.5, Celsius 50/29.9, Prime 55/33, Nocco 48/28.5, Reign 58/35, Gorilla 42/24.9.
2. **Portfolio Command Center** (2026). https://github.com/18honza/Portfolio. Local Python dashboard for a Trading212 account in CZK. Streamlit, pandas, cvxpy, plotly, yfinance. Six tabs: overview, positions and signals, orders and history, plays and research, optimizer (efficient frontier, max-Sharpe and min-volatility portfolios), risk (VaR, CVaR, beta, Sortino, correlations, drawdown, concentration). Recommendations only: it never places an order. AI-assisted: daily research runs through Claude Code. Never show returns or holdings.
3. **Vyvent** (2026). https://github.com/18honza/vyvent. Prototype of a Czech event ticket marketplace. React, TypeScript, Vite, Tailwind. Catalogue, event detail, checkout, sign-up screens. Runs on mock data; not a live product, and the site must say so.

4. **Magdon Design** (finished 26 December 2026). https://magdon.cz, live. Website of Magdon Design, a graphic design, photo and video studio in Ostrava, founded 2009. Czech. Jan did all of the website work. The owner agreed to the name and screenshots being shown. Not made with Jan's own agent workflow, so never say or imply it was. Whether it was paid is unknown: do not state it. The studio's photos and printed work shown on it are the studio's, not Jan's.

### Building with AI agents
- Jan made his own custom skill and a workflow that orchestrates several subagents from more than one AI company (OpenAI and Anthropic). This site was built with it.
- He wants people to think "wow", in a professional tone. Never explain how it works: no roles, steps, levels, checks, skill name, file names or diagram that gives the structure away.
- Mobile and desktop apps: he builds them, but no finished one exists to show. Vyvent (prototype) and Portfolio Command Center (local dashboard) are the only apps on hand.

### His gear
- Boots he wears: La Sportiva Aequilibrium ST GTX.
- Motorsport favourite: Charles Leclerc's helmet, a recent season. Jan was told that sponsor logos are other companies' trademarks and chose to include them.

## Brand Commitments
- Name: Jan Jirák.
- Existing asset: a 3D cartoon render of his head, 900x900 on near-black, in two aligned versions: with sunglasses (`.design-crew/source/hero-face.webp`) and without (`.design-crew/source/hero-face-hover.webp`). It must appear.
- Inspiration he named, to learn from and never copy: konrad.design (3D skateboard moving through the page on scroll), amitchdesign.com (keychain with charms as the menu), kiabai.me (a playful pool world with objects). First screens are in `.design-crew/refs/`.

## Evidence on Hand
No testimonials, client names, results, metrics from client work, or photographs exist. Do not invent them.

## Product Principles
1. A recruiter in a hurry gets the facts without playing.
2. The play is evidence: it shows how Jan thinks, not only that he likes 3D.
3. Honest labels: sample data, mock data, in progress and AI-assisted are said plainly.
4. Everything works without 3D, without a mouse and with reduced motion.

## Accessibility & Inclusion
WCAG 2.2 AA (inferred target).
