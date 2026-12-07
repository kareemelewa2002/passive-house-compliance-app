# Passive House Compliance Engine

Bachelor thesis (B.Sc. CS&E, German University in Cairo). A browser-based tool that checks building-envelope assemblies against the Passive House standard in real time: a pure TypeScript physics engine behind a Next.js dashboard, with IFC/BIM import and a 3D viewer.

## Overview

Passive House compliance depends on several coupled calculations (thermal resistance, moisture, summer behaviour, annual energy balance) that are normally spread across separate tools. This project runs them together and reports pass/fail against the standard's limits, including the 15 kWh/m²a annual heating and cooling demand thresholds. Change a layer, re-run, and the result updates immediately.

## Key features

- **Steady-state envelope model** following ISO 6946: layered walls, roofs and slabs as series thermal resistances, U-values, thermal bridges.
- **Hygrothermal checks:** temperature and vapor-pressure profiles through the assembly, condensation risk (Magnus saturation-pressure relations) and surface hygiene KPIs.
- **Summer dynamic response:** thermal mass (density x specific heat x thickness) and solar gains per facade orientation.
- **Annual energy balance:** monthly heating and cooling demand compared against the 15 kWh/m²a limits.
- **IFC / BIM import:** IFC files are parsed in the browser with `web-ifc` (WebAssembly); material layers are extracted, matched to the material database and fed into the same engine. 3D model viewer built on `three`.
- **Climate zones:** 6 seeded zones (Cairo, Würzburg, Oslo, Phoenix, London, Singapore) with monthly temperature and irradiance data, for validating the same assembly across very different climates.
- **Building archetypes** for quick starting points, interactive charts (`recharts`) and PDF report export.

## Architecture and stack

| Layer | Technology |
| --- | --- |
| App | Next.js (Server Actions), React, TypeScript, Tailwind CSS |
| Physics engine | Pure TypeScript modules in `src/physics` (no numeric library dependencies) |
| BIM | `web-ifc` (WASM), `three`, importer in `src/bim` |
| Data | SQLite via `better-sqlite3`; schema and seeds in `db/` |
| Visualisation / export | `recharts`, `jspdf`, `html2canvas` |
| Tests | Jest and ts-jest (`src/tests`): physics, hygiene, IFC layer ordering and material matching, KPI diagnostics |

```
db/          SQLite schema and seed data (materials, climate zones)
scripts/     database seeding, thesis figure generation
src/app/     Next.js dashboard and server actions
src/bim/     IFC importer
src/lib/     database access, IFC extraction and material matching, KPI diagnostics, PDF export
src/physics/ envelope, hygrothermal, hygiene, solar, annual balance and compliance modules
src/tests/   unit tests
```

## Run locally

```bash
npm install
npm run db:seed   # create and seed the SQLite database
npm run dev       # copies the web-ifc WASM files, then starts Next.js on http://localhost:3000
npm test          # run the unit tests
```

## Thesis material

`Thesis_Defense_Kareem.pptx` and `Thesis_Defense_Notes.txt` contain the defense slides and speaker notes.
