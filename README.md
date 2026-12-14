<p align="center"><img src="site/brand/c172-logo.png" alt="FlyGACA C172 Twin logo" width="200"></p>

# FlyGACA — Cessna 172N Digital Twin

[![CI](https://github.com/FlyGACA/C172/actions/workflows/ci.yml/badge.svg)](https://github.com/FlyGACA/C172/actions/workflows/ci.yml)
[![Content gate](https://github.com/FlyGACA/C172/actions/workflows/qoder-gate.yml/badge.svg)](https://github.com/FlyGACA/C172/actions/workflows/qoder-gate.yml)
[![Code: MIT](https://img.shields.io/badge/code-MIT-blue.svg)](LICENSE)
[![Model and figures: all rights reserved](https://img.shields.io/badge/model%20%26%20figures-all%20rights%20reserved-lightgrey.svg)](LICENSING.md)
[![Dependabot](https://img.shields.io/badge/Dependabot-enabled-brightgreen?logo=dependabot)](https://github.com/FlyGACA/C172/network/updates)

<div dir="rtl">

**التوأم الرقمي لطائرة سيسنا 172N** هو مشروع FlyGACA التعليمي ثلاثي الأبعاد: هيكل طائرة مبني في Blender بمرجع رسم المصنّع ثلاثي المناظر، وقمرة قيادة ومحرك مفصّلان في 1,198 جزءاً مسمّى، ونموذج طيران بست درجات حرية بأرقام مأخوذة من دليل التشغيل (POH) مع ثلاثة دروس طيران، وأشكال كتاب ودليل تدريب بالعربية والإنجليزية. الموقع: [c172.flygaca.com](https://c172.flygaca.com). كل ما هنا تقريب تعليمي وليس معتمداً للطيران أو الصيانة أو التدريب.

</div>

Canonical repository for the FlyGACA Cessna 172N educational 3D project (replaces `n172`).
Reference aircraft: **Cessna 172N, 1979 model**, factory-standard educational baseline;
the configuration of a specific serial number is not verified.

**Contents:** [Quick start](#quick-start) · [The site](#the-site) · [Explore the model](#explore-the-model-and-its-references) · [Phases](#phases) · [Development](#development) · [Safety](#safety) · [Related repositories](#related-repositories) · [Contributing and security](#contributing-and-security) · [Independence and licence](#independence-and-licence)

## Quick start

```bash
python3 -m http.server 8000
# then open http://localhost:8000/08_realistic_digital_twin/ (Phase 7: /07_kinematic_twin/)
```

Rebuilding the model, the figures or running the tests needs Node and Python 3; the full command table is under [Development](#development).

## The site

The repository root is the deployed folder (`c172.flygaca.com`). [`index.html`](index.html) is the front door: it opens the Phase 8 aircraft, links the flight lessons, the pilot's seat, the gallery and the parts index, and lists the earlier phases as an archive. It used to redirect to the archived Phase 6 viewer.

- The facts on the page (the part count, the lessons, the phases, and the names of the parts called out on the hero picture) are read from [`site/home-data.js`](site/home-data.js), which `npm run build:site` writes from `RELEASES.md`, `shared/js/lessons.js` and the Phase 8 parts index. `npm run check:site` and `npm test` fail when it is stale.
- The header, footer, colours and type come from the Ufuq design system, vendored in [`site/ufuq/`](site/ufuq/README.md) and never edited here. The page is in Arabic and English, in a day and a night theme.
- Who may open the site is set at Cloudflare, not in the pages: [`docs/ACCESS.md`](docs/ACCESS.md).

**Latest: [Phase 8 — realistic digital twin (Blender-built airframe, cockpit, engine)](08_realistic_digital_twin/)**
and **[Phase 9 — book figures](09_book_figures/)**. The outline of the Phase 8 airframe follows the
manufacturer's three-view drawing ([how](08_realistic_digital_twin/docs/05_shape_reference.md)), and the
model goes under the skin: structure, control runs, systems, the insides of the engine and of the
instruments, cabin air and lights, seats, doors and baggage fittings, avionics, and fasteners, as 1,198 separate named parts,
any of which can be drawn or exported on its own ([parts index](08_realistic_digital_twin/docs/06_parts_index.md),
[atlas](09_book_figures/atlas/README.md)).

**The viewer flies.** A small six-degree-of-freedom flight model moves the aircraft, its control surfaces and
its instruments. Its numbers come from the Pilot's Operating Handbook where the handbook has them, and each one
is labelled POH, POH-derived or estimated; it has no certified fidelity
([the model, its validation against the handbook and every number](08_realistic_digital_twin/docs/08_flight_model.md)).
Three flight lessons use it: a stall and its recovery, a go-around and an engine failure after takeoff, each
checked step by step against the handbook's procedure and each with a demonstration. The cockpit is a
[pilot's seat](08_realistic_digital_twin/docs/09_pilots_seat.md): the head turns and the body leans within
limits, and the hand works the controls it can reach, on the model itself; those limits are estimates.
Nothing in the flight model or the seat is measured: [the survey that would change that](08_realistic_digital_twin/docs/10_flight_survey.md)
is ready to receive an aircraft's numbers and has none.

![Phase 8 exterior](08_realistic_digital_twin/docs/renders/phase8_front_quarter.png)

![Book figure S-4: major components of the aircraft](09_book_figures/out/preview/aircraft-exterior.en.png)

## Explore the model and its references

Start with [Phase 8](08_realistic_digital_twin/) for the Blender model or [Phase 9](09_book_figures/) for book figures. Use the [shape reference](08_realistic_digital_twin/docs/05_shape_reference.md) and [parts index](08_realistic_digital_twin/docs/06_parts_index.md) to trace geometry and components.

```mermaid
flowchart LR
N0["Three-view reference"]
N1["Blender airframe and systems"]
N2["GLB exports and browser viewer"]
N0 --> N1
N1 --> N2
```

## Phases

| # | Folder | Contents |
|---|---|---|
| 01 | [`01_initial/`](01_initial/) | First editable airframe GLB and its Python/trimesh generator |
| 02 | [`02_classic_analog_v2/`](02_classic_analog_v2/) | Classic analog model, browser viewer, reference photos |
| 02b | [`02b_refined_airframe/`](02b_refined_airframe/) | Refined Phase 2 GLB, Blender enhancement script, viewer, photos |
| 03 | [`03_education/`](03_education/) | Exploded engine, instrument training lab, curriculum |
| 04 | [`04_digital_twin/`](04_digital_twin/) | C172N systems GLB, approximate airframe, learning lab |
| 04b | [`04b_poh_reference/`](04b_poh_reference/) | 1979 POH reference data and revised lab |
| 05 | [`05_systems_lab/`](05_systems_lab/) | Interactive systems lab, lessons, build script |
| 06 | [`06_interactive_twin/`](06_interactive_twin/) | 224-part GLB, Three.js viewer, manifest |
| 07 | [`07_kinematic_twin/`](07_kinematic_twin/) | Rebuilt model with pivots and Lycoming-correct engine, crank-driven animation, documented systems simulation, 10 guided POH scenarios, offline viewer, tests |
| **08** | [**`08_realistic_digital_twin/`**](08_realistic_digital_twin/) | Blender-scripted realistic model (editable `.blend`, three Draco GLB quality levels, generated PBR textures), full cockpit and O-320 engine assembly, PBR viewer with HDR sky, shadows and AO, bilingual part catalogue, Phase 7 simulation and scenarios, Playwright and CI rebuild checks |
| 09 | [`09_book_figures/`](09_book_figures/) | Book figures: [the figure plan](09_book_figures/PLAN.md), a browser-based build to print-ready PDF/SVG in English and Arabic, and four sample figures (instrument from data, system schematic, two labelled illustrations drawn from the Phase 8 model) |
| 10 | [`shared/js/`](shared/js/), [`08_realistic_digital_twin/`](08_realistic_digital_twin/docs/08_flight_model.md) | Flight: a six-degree-of-freedom flight model from the handbook's numbers, flown in the Phase 8 viewer together with the systems simulation; a scripted pilot that flies the handbook's takeoff, landing and stall; three flight lessons (stall and recovery, go-around, engine failure after takeoff) with demonstrations; a first-person pilot's seat with head limits and reachable controls; the intake for a survey of the aircraft and the pilot (no record yet); tests that state the tolerances |
| 11 | [`11_training_handbook/`](11_training_handbook/README.md) | FlyGACA's own C172N training handbook in English and Arabic, a web page and A4 PDFs: the twin's POH records with the page of each value, in FlyGACA's words; not a POH and not for flight |

Folders 01–06 are the original release packages, imported unchanged; see
[RELEASES.md](RELEASES.md). Their integrity is checked against
[`SHA256SUMS.txt`](SHA256SUMS.txt) (the upload package's own README is kept at
[`docs/archive/UPLOAD_PACKAGE_README.md`](docs/archive/UPLOAD_PACKAGE_README.md)).

## Development

| Command | What it does |
|---|---|
| `npm run build:model` | Rebuild the Phase 7 GLB (Python 3 + numpy) |
| `npm run build:model8` | Rebuild the Phase 8 position maps, textures, `.blend` and GLBs (downloads Blender 4.5 LTS on first use) |
| `npm run posmaps8` / `npm run textures8` | The first two steps alone: where each texel of the painted skins lies (Blender), then the textures and sky HDR (numpy + Pillow) |
| `npm run validate:glb8` / `npm run test:py8` | Phase 8 GLB structure check / pure-Python tests |
| `npm run validate:geometry8` | Check mesh health, published dimensions of the built model, attachments, and that nothing inside shows through the skin |
| `npm run quality` | Validate bilingual metadata, provenance, generated indexes, the parts list and asset budgets |
| `npm run parts:index` | Write the parts index (`08_realistic_digital_twin/docs/06_parts_index.md`) from the built model's parts list |
| `npm run part:list` / `npm run part -- render ...` / `npm run part -- export ...` | List every part of the Phase 8 model; draw any part, assembly or system on its own or in the phantom aircraft; export it as a GLB |
| `python3 09_book_figures/atlas.py` | Redraw the atlas: one picture of every assembly under the skin |
| `npm run threeview8 -- --out DIR` | Scaled outline drawings of the model, to lay over the handbook three-view |
| `npm run measurements:validate` / `npm run measurements:report` | Validate the aircraft survey and compare it with model references |
| `npm run test:e2e8` | Phase 8 browser test (three quality levels, phone width, Arabic) |
| `npm run render8` / `npm run gallery8` | Cycles reference renders and print-size gallery views of the Phase 8 model |
| `npm run figures` | Build the book figures (PDF, SVG, review PNG; English and Arabic) into `09_book_figures/out/` |
| `npm run figures:render` | Re-render the 3D-derived book illustrations and their label anchors in Blender |
| `npm run figures:check` / `npm run test:figures:py` | Build every figure into a temporary folder (fails if text runs off a figure) / test the ink-line rules of the illustrations |
| `npm run verify:model` | Rebuild in a temp dir and compare with the committed GLB |
| `npm run verify:checksums` | Verify the archived phase packages |
| `npm test` | Unit tests: kinematics, POH-referenced simulation behaviour, scenarios, book-figure manifest and provenance |
| `npm run test:e2e` | Browser test with Playwright (`npm ci && npx playwright install chromium` first) |

The Phase 7 and Phase 8 viewers share their simulation, scenarios, and SVG gauges from
[`shared/js/`](shared/js/); the phase-local modules are compatibility entry points.

GitHub Actions runs all of the above on every pull request and push to `main`, and a second job
rebuilds the Phase 8 model with the pinned Blender and compares it with the committed files.
For a dedicated runner, follow [the self-hosted runner guide](docs/SELF_HOSTED_RUNNER.md).

## Safety

All geometry, instruments, engine behaviour and fault scenarios are educational
approximations. They are not validated against a specific aircraft serial number
and are not approved for flight, maintenance or training credit. Refer to the
aircraft-specific POH/AFM and Cessna/Lycoming manuals.

[GACAR and Saudi AIP cross-reference](REGULATORY-CROSSWALK.md) — repository topics, official sections, editions and review gaps.

## Related repositories

Each subject has one home; the others link to it and copy from it unchanged.

| Repository | What it owns | How it meets this one |
| --- | --- | --- |
| [FlyGACA/C172](https://github.com/FlyGACA/C172) (here) | The aircraft: the Cessna 172N model, its book figures and its handbook | |
| [FlyGACA/airport](https://github.com/FlyGACA/airport) | Aerodromes: the AD 2 cards, diagrams and plates, their site and the atlas book | The cards began here and moved there on 17 November 2026; [`09_book_figures/atlas/`](09_book_figures/atlas/README.md) is the first batch, kept as a record. It copies this repository's drawing helpers unchanged |
| [FlyGACA/saudi-airspace](https://github.com/FlyGACA/saudi-airspace) | Airspace: volumes, routes, waypoints, navaids, the map and the 3D viewer | The book figures draw on its data; the two sites link to each other in their footers |
| [FlyGACA/UFUQ](https://github.com/FlyGACA/UFUQ) | The design system | `site/ufuq/`, copied unchanged |
| [FlyGACA/Office](https://github.com/FlyGACA/Office) (private) | Company documents: the [repository roster](https://github.com/FlyGACA/Office/blob/main/contracts/repository-roster.json), [company facts](https://github.com/FlyGACA/Office/blob/main/01-governance/company-facts.md) and the [GACAR and AIP repository audit](https://github.com/FlyGACA/Office/blob/main/04-compliance-ksa/gacar-aip-repository-audit-2026-11-11.md) | The audit of 11 November 2026 covers this repository: it attaches no finding to it and records its educational scope, with no operational or training-credit approval. These links need access to the private repository |

## Contributing and security

One change per pull request, branched from `main` and named after the change; `main` is protected and every change arrives through a pull request. Any regulatory statement cites the exact GACAR part and section, and English and Arabic text are kept consistent. The organization's [CONTRIBUTING.md](https://github.com/FlyGACA/.github/blob/main/CONTRIBUTING.md), [CODE_OF_CONDUCT.md](https://github.com/FlyGACA/.github/blob/main/CODE_OF_CONDUCT.md) and [SUPPORT.md](https://github.com/FlyGACA/.github/blob/main/SUPPORT.md) apply here.

Never open a public issue for a vulnerability: use this repository's **Security** tab or email i@flygaca.com, as described in [SECURITY.md](SECURITY.md).

## Independence and licence

FlyGACA is an independent educational project. It is not affiliated with, endorsed by or operated by the
General Authority of Civil Aviation (GACA / الهيئة العامة للطيران المدني), Textron Aviation (Cessna) or Lycoming.
Manufacturer and product names are used only to identify the aircraft the model describes; handbook values
quoted here remain their publishers' material. GACA ([gaca.gov.sa](https://gaca.gov.sa)) is always the authoritative source.

The project's own code is released under the [MIT License](LICENSE). The three-dimensional model, the pictures
made from it and the training handbook are not: all rights in them are reserved. [LICENSING.md](LICENSING.md)
says which is which, and what holds for versions published before that change. Third-party material keeps
its own licence, for example the vendored Three.js build (`08_realistic_digital_twin/vendor/three/LICENSE`).

---

🇸🇦 صنع في المملكة العربية السعودية

Aviation engineering shared openly from Saudi Arabia, in the spirit of Vision 2030's investment in science, research and advanced skills.
