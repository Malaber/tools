# Malaber Tools

Small tools. Suspiciously useful.

A collection of JavaScript browser helpers I needed, built, and made public. No accounts, no subscriptions, no discovery calls. Apparently sharing a folder can be a product strategy.

**Website:** [tools.malaber.de](https://tools.malaber.de)

Everything runs in the browser. User files stay on the user's device. There is no application backend, analytics, CDN, or runtime framework.

## Run locally

Requires Node.js 24 or newer. There are no npm dependencies to install. The first build downloads eight licensed example photographs into a local cache; later builds reuse the cache. Published tools still have no external runtime dependencies.

```sh
npm start
```

Open [localhost:4173](http://localhost:4173). This builds the site and serves `dist/`. After editing source files, run `npm run build` and refresh. Set `PORT` to change the preview port.

```sh
npm test
npm run build
```

The source HTML is build input: preview `dist/` to see the complete site with the generated collection, navigation, footer, and favicon.

## Add a tool

1. Create a root folder with a lowercase URL slug, such as `my-tool/`.
2. Add a complete `index.html` containing a concise `<title>`, a `<meta name="description" content="…">`, and a `<main>` landmark. Use quoted HTML attributes.
3. Keep the tool's JavaScript, CSS, and assets in that folder. Use relative URLs for its own assets.
4. Build and check the overview and the tool at `/my-tool/`.

That's the whole registration process. The build discovers root folders containing `index.html` and sorts them by folder name. The title and description are the single source for each overview card. Adding, renaming, or removing a folder updates the collection and count automatically. For the live list, use the [website](https://tools.malaber.de/#tools); this README deliberately does not maintain another one.

Infrastructure folders (`assets`, `scripts`, `templates`, `dist`, `node_modules`, `redirects`) and hidden folders are excluded. The build copies tool assets but excludes Markdown, hidden files, `node_modules`, and symbolic links. Every tool HTML page must be a complete document with a main landmark; shared chrome is injected at build time, including on nested pages. HTML fragments should use another extension.

## Shared layout and branding

- `index.html`: overview template and copy; tool cards and counts are generated.
- `templates/`: shared head tags, navbar, and footer. Do not copy them into individual tools.
- `assets/site.css`: namespaced shared styles and overview design. Tools may keep their own styles; avoid overriding `.site-*` or `--site-*` names.
- `assets/mark.svg`: scalable interpretation of the M/code mark in `branding.png`, reused for the logo and SVG favicon.
- `branding.png`: original visual reference; not shipped in the build.
- `scripts/build.mjs`: dependency-free static generator. Generated `dist/` is ignored by Git and recreated from scratch.

The global palette follows the reference: navy, white, magenta, violet, and cyan. The overview has a sense of humor. Form labels should still make sense before coffee.

## Deployment

`.github/workflows/pages.yml` tests and builds pull requests. Every push to `main` tests, builds, uploads **only `dist/`**, and deploys to GitHub Pages. A manual run on `main` can deploy too. PRs never deploy.

The repository's Pages publishing source must be **GitHub Actions** (already configured). The custom domain must be set to `tools.malaber.de` in Pages settings with its DNS pointing to GitHub Pages. `CNAME` records the domain in source and is copied into the artifact; Actions deployments use the domain configured in Pages settings. The site uses root-relative shared URLs and is intended for that custom domain.

No generated HTML commits or separate publishing branch are needed. The workflow uses GitHub's [custom Pages workflow](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) actions.

Legacy URLs can be retained using `redirects/<old-slug>/index.html` plus local redirect assets. These routes are published without collection cards and cannot overwrite existing routes. Preserve URL fragments in client-side redirects when existing links depend on them.

## Guided tours

In the floor planner, select **Rundgang → Tour und Blickpunkte (POIs) bearbeiten**.
Walk to a position, aim the camera, name the view and add it. A signed pan starts
from that view (positive turns right). Leave the name blank for a transit point
at a door or corner. Order the stops yourself and preview the route with both
furnishing options before exporting. A blocked leg needs an intermediate point.

Version 2 keeps the ordered `tour` array of [x, y] positions in metres. Optional
`pois` entries use a zero-based `at` index, a `label`, and `yaw`, `pitch` and
optional `pan` in degrees. Yaw starts along +X and increases towards +Y.
A POI at index zero sets the opening view. Older tours without POIs still play.
For standalone integrations pass `walkthroughScripts` from `floor-planner/walkthrough.js`
as the controls argument to `standaloneSceneScript`.

The room dots follow the current POI. During playback a dot seeks to the start
of that pan, preserving pause. In free exploration it jumps to the centre of
the view. To close the route on the original camera, repeat the first named
point's coordinates as the last unnamed waypoint. Include
`floor-planner/stations.css` alongside `expose/expose.css` in custom exports.
