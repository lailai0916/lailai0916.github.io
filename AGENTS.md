# Repository instructions

Runtime-neutral guidance for AI coding agents in this repo. This file is the always-loaded
**map**; deep per-area detail lives in `.agents/rules/*.md`. Before editing a path, read the
rules whose `paths` glob matches it.

## Personal style — use lailai-skill

lailai's **general, cross-project** style — Chinese voice and wording, Markdown, LaTeX math,
OI C++, design principles (统一·简约·现代), who he is and how he decides — lives in the
external **`lailai-skill`** Agent Skill. Before any task touching voice, writing, code, design,
or judgment, load its `SKILL.md`, then the relevant `references/` / `profile/`. Its canonical
source is `https://github.com/lailai0916/lailai-skill`; the documented user installation is
`~/.agents/skills/lailai-skill/`.

**This repo's internal Agent guidance has priority for site-specific behavior.** `.agents/`
owns frontmatter, Docusaurus/MDX components, content taxonomy, i18n, design-system, and solution
mirror rules. `lailai-skill` supplies cross-project personal style and routes specialized work.
Do not vendor, submodule, or copy it here. If it is unavailable, stop before style-sensitive
work and ask the user to install or expose the canonical Skill.

## Project

Source for [lailai's personal website](https://lailai.one) — Docusaurus 3 (TypeScript), Node `>=20` (CI uses Node 24). Deployed via GitHub Actions to GitHub Pages and rsynced to a custom server (`.github/workflows/deploy.yml`).

CI builds `en` and `zh-Hans` in parallel on separate runners. Each build sets `BUILD_LOCALE`
and passes `--locale`; explicit locale base URLs keep Chinese routes under `/zh-Hans/`.
Rspack caches are restored after `npm ci` and keyed by locale, Node version, lockfile,
configuration, and commit, with reuse across commits. Only successful builds are cached.
The publish job combines both artifacts, preserving hidden static files, then runs
`.github/scripts/validate-build.py` before syncing the server and deploying GitHub Pages.
After syncing, it compares the bilingual public homepages, application-component and contest
documentation, and entry assets with the exact build before deploying GitHub Pages.
The validator also checks that archive year filters match on tag/author detail routes and that
Overview has a nonzero post count in both locales. Blog aggregate links must resolve to built pages.
It validates heading text, attributes, self-links, and both full and collapsible table-of-contents
targets on every sitemap page.
The root `postinstall` script verifies React DOM 19.3.1's native UTF-8 streaming fix in development
and production using `.github/scripts/check-react-ssr.mjs`. Keep React and React DOM pinned together.
Review the streaming boundary test before accepting a new version. It checks Chinese text and
heading anchors for stray NUL bytes without modifying installed dependencies.
Keep `npm run check:ci` in the build jobs; normal local `npm run build` still builds both locales.
After each locale build, `.github/scripts/check-performance.py` checks `.github/performance-budgets.json`
against the HTML entry assets and Docusaurus's generated client/route manifests. Fonts stay
external so CSS does not carry unused subsets. The `problemChunks` plugin shares the contest
catalog; `src/remark/remarkProblem.ts` imports it only in MDX that uses `Problem`, preserving
route preloading and complete SSR. CI verifies automatic imports with
`.github/scripts/check-problem-imports.mjs`.

## Commands

```bash
npm start                 # Dev server (default English locale)
npm run start:zh-Hans     # Dev server in Simplified Chinese
npm run build             # Production build into ./build
npm run serve             # Serve the built site locally
npm run clear             # Clear Docusaurus cache (.docusaurus)

npm run i18n              # Regenerate translation JSON for zh-Hans
npm run format            # Prettier write across the repo
npm run lint              # ESLint over src/ (flat config, eslint.config.mjs)
npm run typecheck         # tsc, no emit
npm run check:analytics    # Analytics privacy, attribution, session recovery and batched blog pageviews
npm run check             # i18n + format + lint + typecheck + analytics — run before every commit
npm run check:ci          # check + fail if generation or formatting changed the worktree
```

There is no test runner. `npm run check` is the gate.

- **Temporary artifacts:** Keep one-off development scripts, screenshots, benchmark reports, and
  debugging output in a temporary directory outside this repository.
- **Maintained checks:** Regression tests may live beside production code when they protect a
  defined behavior and have a documented execution command. Integrate recurring checks into local
  validation or CI. Installation, build, and deployment checks live in `.github/scripts/`; do not
  add a test framework for one-off verification.
- **Maintenance documentation:** Record stable repository architecture, usage, and conventions in
  the existing owning document. Link to canonical rules instead of copying them. Keep task logs and
  experimental records outside the repository. Published blog and documentation content follows its
  own rules.

**Lint layer is deliberately lean** (`eslint.config.mjs`, flat config, `src/` only): Prettier owns formatting and tsc owns types, so ESLint carries no stylistic rules — just what the other two can't see. That's `typescript-eslint` recommended (minus `no-explicit-any` and `no-require-imports`, both of which fight legitimate Docusaurus/webpack patterns here) plus the two **classic** React Hooks rules (`rules-of-hooks` error, `exhaustive-deps` warn). Do **not** switch react-hooks to its v7 `recommended-latest` — the React-Compiler rules it adds (`set-state-in-effect`, `refs`, `immutability`) flag valid patterns and drown the signal. Unused-var escape hatch: `_`-prefix.

## Rules index

Path-scoped detail — before editing, read each file whose scope matches the target paths.
Don't restate their content here; extend the file itself.

| Rule                                                               | Scope                                     | Covers                                                                                                           |
| ------------------------------------------------------------------ | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| [`.agents/rules/components.md`](.agents/rules/components.md)       | `src/**` ts·tsx·css                       | `@lailai0916/ui` integration, CSS-Module layout & rule ordering, hover-motion limits, text-overflow, MDX widgets |
| [`.agents/rules/i18n.md`](.agents/rules/i18n.md)                   | `src/**`, `i18n/**`                       | `translate()` workflow, five-prefix taxonomy, key shapes, orphan cleanup                                         |
| [`.agents/rules/comments.md`](.agents/rules/comments.md)           | `src/**`, `*.ts`                          | code-comment style (site-specific slice)                                                                         |
| [`.agents/rules/datetime.md`](.agents/rules/datetime.md)           | `src/**`, `docusaurus.config.ts`          | instant/calendar/duration semantics, storage offsets, visitor display zones, API boundaries                      |
| [`.agents/rules/writing-style.md`](.agents/rules/writing-style.md) | `blog/**`, `docs/**`, translated MDX      | frontmatter, English title capitalization, content envelope, site exceptions, MDX widgets, images, and links     |
| [`.agents/rules/solution-sync.md`](.agents/rules/solution-sync.md) | solution posts and Luogu contribution doc | Site mirror/frontmatter and AI-index layer; full Luogu workflow is routed by `lailai-skill`                      |

## Architecture

### Directory map

| Path                                    | Purpose                                                                                                                                                                                                                                 |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/`                                 | Three doc sets — `contest/`, `note/`, `project/`; sidebars hand-curated in `sidebars.ts`, not auto-generated. `contest/_problems/` contains non-routed MDX partials rendered only through `<Problem>`.                                  |
| `blog/`                                 | MDX posts by topic folder; `authors.yml` + `tags.yml` are controlled vocabularies (unlisted values warn at build)                                                                                                                       |
| `src/pages/`                            | Custom React pages (`about`, `travel`, `friends`, `resources`, `settings`, `insights`, `changelog`, `privacy`, and the bespoke `index`). Page-local React sits in a `_components/` subfolder (leading `_` stops Docusaurus routing it)  |
| `src/theme/`                            | Swizzled Docusaurus overrides (Blog\*, Root, `DocItem/*`, `BlogShared/*`, …) — use `npm run swizzle`, don't hand-copy (`@theme/Layout` is intentionally un-swizzled)                                                                    |
| `src/components/LaikitProvider/`        | Adapter for the external `@lailai0916/ui` design system → [`.agents/rules/components.md`](.agents/rules/components.md)                                                                                                                  |
| `src/components/` (site widgets)        | Author-facing MDX widgets, shared `Article/` chrome, one-off `Playground/` demos → [`.agents/rules/components.md`](.agents/rules/components.md)                                                                                         |
| `src/hooks/`, `src/utils/`, `src/data/` | Shared hooks, helpers, and static data (`resources`, `changelog`, `travel`, `moments`)                                                                                                                                                  |
| `src/plugins/`                          | Local Docusaurus build plugins; `privacyLastUpdate` publishes each Privacy body file's latest Git commit time; `blogCatalog` exposes current-locale blog metadata; `friendFeedManifest` exports RSS sources from `src/data/friends.tsx` |
| `static/`                               | Copied verbatim to site root — `CNAME`, `.nojekyll`, verification files, image/JSON assets                                                                                                                                              |

Custom-page notes: `insights` is live Umami traffic. `blog/overview` and `blog/moments` live under the blog area and reuse `BlogShared/Scaffold` (single-column blog chrome). The scaffold places Blog / Moments / Archive / Overview navigation above every blog page. `/blog/archive` offers year and tag browsing plus search; generated `/blog/tags` and `/blog/authors` list routes redirect there, while their detail routes remain available.

### Non-obvious gotchas

- **Friends' posts backend:** `src/data/friends.tsx` is the only authored subscription list. An optional literal `rss` URL opts a friend into collection. Each production build exports `friend-feeds.json`; the cloud server reads `/var/www/lailai.one/friend-feeds.json` hourly with `lailai-friend-feed.timer`. Maintain the collector, its tests, and deployment configuration directly in `/opt/lailai-friend-feed/` on that host, independently of this static-site repository, following the same separation as `/opt/lailai-sys-api/`. The collector runs as the dedicated `friend-feed` user and writes `/var/lib/lailai-friend-feed/posts.json`; Caddy serves it at `/api/friends/posts` through `/etc/caddy/friend-feed.Caddyfile`. Keep runtime data outside the site's `rsync --delete` target. The collector retains old articles only for failed configured sources, clears successful empty sources, prunes removed sources, and atomically replaces the output. A failed source-manifest load leaves the output untouched; an entirely failed collection does not advance its update timestamp. Run `python3 -m unittest discover -s /opt/lailai-friend-feed -p 'test_*.py'` on the server for backend changes. Subscription-manifest validation runs during the website build.

- **UI library documentation:** `docs/project/ui/` is the public usage guide for `@lailai0916/ui`, with a hand-curated category in `projectSidebar`. Keep examples and component inventories aligned with the installed package. MDX previews import the package directly and inherit the site's provider; never mount another `ThemeProvider` inside a documentation preview. Shared component implementation remains in `lailai0916/ui`.

- **Build-time metadata:** `docusaurus.config.ts` shells to `git` (via `safeGit`) for `BUILD_TIME` / `GIT_SHA` / `GIT_COUNT` / `DEBUG_ID`, exposed as `customFields`. Keep the fallback intact — the site must still build outside a git checkout.
- **Umami recorder:** `src/clientModules/umamiRecorder.ts` loads the official recorder only when the production tracker is present, reusing its website ID. Skip iframe contexts so the analytics heatmap preview does not record itself. Sampling, input masking, and replay duration are configured on the Umami server; keep both Privacy page locales aligned with those settings.
- **Umami events:** `src/utils/analytics.ts` is the typed event gateway; `src/clientModules/analytics.ts` owns delegated link activation, and `useSearchAnalytics` owns settled searches. The server-only `src/plugins/analytics` injects the `analyticsPolicy.ts` head bootstrap before the production tracker so the first request also removes unsupported query parameters and search-page query titles, without copying the bootstrap into the client configuration. See `.agents/rules/components.md` for the event schema and counting rules. The recorder is a separate collection path; do not claim this tracker policy sanitizes replay data.
- **Browser storage:** both locales explicitly share the root site's original Docusaurus namespace. The config's head script migrates the old Chinese theme and accent slots before the framework restores the theme; keep it ahead of the framework's theme bootstrap and remove migrated slots so resets cannot restore old choices.
- **Markdown pipeline:** docs, blog, and pages share one plugin set — `remark-math` + `rehype-katex`, `remark-plugin-npm2yarn`, Mermaid, live-codeblock; admonitions add a custom `example` keyword. With no extra Prism languages configured, `prismOnDemand` skips the classic theme’s global language registration so code blocks bring in Prism with their route. The `LiveCodeBlock` wrapper loads the editor and JSX compiler only for live examples.
- **Image zoom:** `src/components/ImageZoom`, mounted by `Root`, registers `.markdown img:not([data-link-icon]), img[data-zoomable]` as content is mounted and removes disconnected images. Linked images retain their link action. The native modal preview supports keyboard opening, Escape, a close control, reduced motion, and focus restoration. Custom pages opt in with `data-zoomable`; Moments images carry their original dimensions to reserve layout space.
- **Travel globe** (`src/pages/travel/_components/Map`): `createGlobeSurface` paints one 4096×2048 transparent country atlas from local GeoJSON. A front-side-only `MeshBasicMaterial` keeps colors independent of lighting; visited countries use the primary color at 30% opacity in both themes, with thin primary-color borders drawn last. Unvisited land has a faint neutral fill and border. A view-dependent rim outlines the clear ocean without an opaque sphere or graticule. Theme changes repaint the texture and rim without rebuilding geometry. Dispose the material, texture, and canvas backing store on unmount. GeoJSON must follow RFC 7946 right-hand winding, or `geoPath` fills each polygon's complement. The canvas `backgroundColor` stays `rgba(0,0,0,0)` (react-globe.gl rejects `transparent`). `onGlobeReady` can fire before the React ref is attached: record readiness in the callback, then configure the instance in an effect after commit. Required map generation uses a cancellable timer, never an idle callback. Automatic rotation pauses offscreen and in hidden tabs, and respects reduced motion.
  - **Hangzhou marker:** `LocationMarker` draws a cached PNG pin onto a separate Canvas2D overlay at the display's pixel density, while leaving the globe's WebGL pixel ratio unchanged. It hooks the scene's `onAfterRender` and restores that callback on cleanup; do not add another animation loop or per-frame DOM updates. Avatar loading is independent of map readiness, and the back-side fade respects reduced motion.
  - **Country hover:** `pickGlobe` intersects the pointer ray with the origin-centred sphere, then the existing bounding boxes and `geoContains` resolve the country. Pointer movement and OrbitControls camera changes share one pending animation-frame callback; do not restore fixed-interval polling while the pointer and camera are stationary. The library's unused object picking is disabled with `enablePointerInteraction={false}`; OrbitControls still owns dragging and rotation.
  - **Touch hit region:** the WebGL canvas is clipped to the sphere's projected silhouette so transparent corners allow native page scrolling. Update the clip on camera changes and resize without another animation loop; leave the separate location-marker canvas unclipped. Keep vertical and horizontal sphere dragging available.

### Path alias

`@site` resolves to the project root, e.g. `import Summary from '@site/src/components/Article/Summary'`; shared UI imports use `@lailai0916/ui`.

## Conventions

Site-specific rules (general taste — 精益求精, edit-don't-rewrite, comment the _why_, no AI-tells — lives in the external Skill's `profile/` and `references/`):

- **Reuse `laikit` primitives** before adding a component; preserve the site's existing typography, colors, surfaces, and control behavior; page layouts may differ without introducing a new visual style.
- **i18n is mandatory** — a new user-facing string needs both a `translate()` call and a `zh-Hans` entry in `i18n/zh-Hans/code.json`.
- **English titles and headings** across UI and content follow the shared [capitalization rules](.agents/rules/writing-style.md#english-capitalization).
- **Own domains: destination → link, identifier → `` `code` ``, never bare.** Full rule + rationale in [`.agents/rules/writing-style.md`](.agents/rules/writing-style.md) (_Links and references_) — repeated here because it binds **outside** that file's blog/docs path scope: `src/pages/{about,privacy}`, `src/data/changelog.tsx`, and both READMEs.
- **Verify before committing** — `npm run check` must exit clean; for UI changes, also confirm in the `npm start` dev server.
- **Style checker hook** — `.claude/settings.json` wires a `PostToolUse` hook to the user-level `lailai-skill` mechanical checker on every edited `.md`/`.mdx`/`.cpp`/`.ts`/… file. It is **diff-aware** (only lines changed since `HEAD` are checked, so legacy `\dfrac`/「显然」in old notes don't block unrelated edits) and blocks (exit 2) on ERROR-tier violations. WARN-tier is advisory. If the checker is unavailable, the hook exits without inventing a project-local copy.
- **Semantic review route** — for judgment-class rules the mechanical checker cannot cover,
  load the external `lailai-skill` and its `prompts/review-style.md` directly. This repository
  contributes only matching site-local rules; do not keep a local reviewer wrapper or copy.
- **Small changes go straight to `main`.** Reserve branches and PRs for substantial multi-file work the maintainer explicitly asks to have reviewed.

Prettier: `printWidth: 100`, `singleQuote: true`, `trailingComma: 'es5'`. TypeScript is `strict`.

## Keep Agent guidance current

These files are living documentation — update them in the same change that invalidates them,
before declaring the task done:

- Rename / move / delete a component, or change a widget / taxonomy / authoring convention → the matching `.agents/rules/*.md` (and any inventory in this file).
- Change commands, build / deploy, architecture, or directory layout → this file.
- Record **durable** conventions, not transient task state. Verify against the actual code (grep, read) before writing — stale guidance is worse than none. When unsure whether something belongs, surface it to the maintainer rather than silently adding or omitting it.
- `CLAUDE.md` and `.claude/rules` are compatibility pointers; do not
  maintain duplicate instructions there. Claude-only hooks and launch settings may remain under
  `.claude/`.
