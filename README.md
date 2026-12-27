<img src="public/favicon.svg" width="64" height="64" alt="">

# Jan Jirák, personal site

A static site built with Astro and three.js, hosted on Cloudflare Workers.

| Command | What it does |
|---|---|
| `npm install` | Installs everything (Node 22.23.4 or newer) |
| `npm run dev` | Opens an editable version at http://localhost:4321 |
| `npm run build` | Builds the finished site into `dist/` |
| `npm run check` | Checks the code for type errors |
| `npm test` | Builds the site into a temporary folder and tests it, together with the rope |

## Publish on Cloudflare

1. In the Cloudflare dashboard, open **Workers & Pages**, choose **Create**, and import this GitHub repository.
2. Keep the project name `jan-jirak`. It has to match `name` in `wrangler.jsonc`.
3. Set the build command to `npm run build` and the deploy command to `npx wrangler deploy`.
4. Deploy. Cloudflare gives you an address ending in `workers.dev`.
5. In **Settings > Build > Build variables and secrets**, add `PUBLIC_SITE_URL` with that full address, including `https://`, then deploy again. This turns on the preview image shown when someone shares the link.

After that, every push to `main` publishes by itself.

When you buy a domain, add it to the project under **Domains**, change `PUBLIC_SITE_URL` to the new address, and deploy again.

## Turn on visitor statistics

1. In Cloudflare, open **Web Analytics**, add the site, and choose the manual JavaScript snippet.
2. Copy only the token from the snippet into a build variable named `PUBLIC_CF_ANALYTICS_TOKEN`, then deploy again.

The privacy notice adds its statistics section by itself when the token is set. Leave Cloudflare's automatic setup off: it would collect statistics without the privacy notice mentioning them.

## Change the content

| What | Where |
|---|---|
| Text on the page | `src/components/` |
| Projects | `src/data/projects.ts` |
| Links, email, phone | `src/data/links.ts` |
| Privacy and legal texts | `src/legal/`, with the date in `src/site.config.ts` |
| Colours, type, spacing | `src/styles/global.css`, explained in `DESIGN.md` |
| CV | Edit `cv/cv.html`, then run `node cv/build.cjs` |
| Where things hang on the rope | First screen and projects: `src/stage/layout.ts`. Outside work and contact: `src/stage/route-plan.ts` |
| Still pictures of the rope | Run `node art/stills.cjs <address of the built site>` after moving or remodelling anything on it |
| Project prints and the opened rope | `art/prints.html` and `art/prints.ts`, then run `node art/prints.cjs`, or `node art/prints.cjs rope` for the rope alone |
| Preview image for shared links | Run `node art/share.cjs <address of the built site>` after changing the first screen |
| Boot | `art/boot.py` (shape in `boot_shape.py`, colours in `boot_paint.py`), then `art/models.mjs`. Needs Blender 4.5 |
| Racing helmet | `art/helmet.mjs`, then `art/helmet-paint.mjs` |
| Other pictures and 3D models | `art/`; each script says at the top how to run it |

The CV and `art/` scripts use the Playwright copy installed with the Claude skills on Jan's computer.
