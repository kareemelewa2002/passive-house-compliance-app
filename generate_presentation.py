"""
Thesis Defense Presentation Generator
Passive House Compliance Engine – BSc 2026
Kareem Elewa

Generates: Thesis_Defense_Kareem.pptx  (22 slides, no embedded notes)
           Thesis_Defense_Notes.txt    (all speaker notes, one block per slide)
"""

from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.util import Inches, Pt
import os

# ─── Color palette ───────────────────────────────────────────────────────────
DARK_BLUE   = RGBColor(0x0D, 0x23, 0x40)   # slide background / headings
MID_BLUE    = RGBColor(0x1A, 0x4F, 0x8A)   # accent bars / sub-headings
LIGHT_BLUE  = RGBColor(0x4A, 0xA3, 0xDF)   # highlights / key figures
WHITE       = RGBColor(0xFF, 0xFF, 0xFF)
LIGHT_GRAY  = RGBColor(0xF2, 0xF4, 0xF7)
ACCENT_GREEN= RGBColor(0x00, 0xB8, 0x94)   # "pass" indicators
ACCENT_RED  = RGBColor(0xE1, 0x70, 0x55)   # "fail" / warning indicators
GOLD        = RGBColor(0xFD, 0xCB, 0x58)   # emphasis / call-outs

# ─── Slide dimensions (16:9 widescreen) ──────────────────────────────────────
SLIDE_W = Inches(13.33)
SLIDE_H = Inches(7.5)

# ─── Helpers ─────────────────────────────────────────────────────────────────

def add_slide(prs, layout_index=6):
    """Add a blank slide (layout 6 = blank)."""
    layout = prs.slide_layouts[layout_index]
    return prs.slides.add_slide(layout)


def set_bg(slide, color: RGBColor):
    """Fill slide background with a solid color."""
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_rect(slide, left, top, width, height, color: RGBColor, transparency=0):
    from pptx.util import Emu
    shape = slide.shapes.add_shape(
        1,  # MSO_SHAPE_TYPE.RECTANGLE
        left, top, width, height
    )
    shape.line.fill.background()  # no border
    fill = shape.fill
    fill.solid()
    fill.fore_color.rgb = color
    return shape


def add_text(slide, text, left, top, width, height,
             font_size=24, bold=False, color=WHITE,
             align=PP_ALIGN.LEFT, word_wrap=True, italic=False):
    txBox = slide.shapes.add_textbox(left, top, width, height)
    tf = txBox.text_frame
    tf.word_wrap = word_wrap
    p = tf.paragraphs[0]
    p.alignment = align
    run = p.add_run()
    run.text = text
    run.font.size = Pt(font_size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = color
    return txBox


def add_bullet_list(slide, bullets, left, top, width, height,
                    font_size=20, color=WHITE, bold_first=False,
                    line_spacing=1.2):
    from pptx.util import Pt as P
    from pptx.oxml.ns import qn
    from lxml import etree
    txBox = slide.shapes.add_textbox(left, top, width, height)
    tf = txBox.text_frame
    tf.word_wrap = True
    for i, bullet in enumerate(bullets):
        if i == 0:
            p = tf.paragraphs[0]
        else:
            p = tf.add_paragraph()
        p.text = f"▸  {bullet}"
        p.alignment = PP_ALIGN.LEFT
        run = p.runs[0]
        run.font.size = P(font_size)
        run.font.color.rgb = color
        run.font.bold = (bold_first and i == 0)
    return txBox


def add_header_bar(slide, title, subtitle=None):
    """Dark blue top bar with white title text."""
    add_rect(slide, 0, 0, SLIDE_W, Inches(1.35), DARK_BLUE)
    add_rect(slide, 0, Inches(1.35), SLIDE_W, Inches(0.07), LIGHT_BLUE)
    add_text(slide, title,
             Inches(0.45), Inches(0.18), Inches(12.4), Inches(0.75),
             font_size=32, bold=True, color=WHITE)
    if subtitle:
        add_text(slide, subtitle,
                 Inches(0.45), Inches(0.9), Inches(12.4), Inches(0.45),
                 font_size=18, bold=False, color=LIGHT_BLUE)


def footer(slide, text="Kareem Elewa  |  BSc Thesis 2026  |  Passive House Compliance Engine"):
    add_rect(slide, 0, Inches(7.1), SLIDE_W, Inches(0.4), DARK_BLUE)
    add_text(slide, text,
             Inches(0.3), Inches(7.12), Inches(12.7), Inches(0.35),
             font_size=11, color=RGBColor(0xAA, 0xBB, 0xCC), align=PP_ALIGN.CENTER)


def divider(slide, top_inches, color=LIGHT_BLUE, thickness=0.04):
    add_rect(slide, Inches(0.45), Inches(top_inches),
             Inches(12.43), Inches(thickness), color)


# ─── Slide data ──────────────────────────────────────────────────────────────
# Each entry: title, subtitle (or None), bullets (list of str), notes (str)

SLIDES = [
    # ── 1 ──────────────────────────────────────────────────────────────────
    {
        "title": "Passive House Compliance Engine",
        "subtitle": "A Physics-Based Web Tool for Building-Envelope Simulation & Standard Verification",
        "bullets": [
            "BSc Thesis Defense  ·  Kareem Elewa  ·  June 2026",
            "Supervisor: [Supervisor Name]",
            "Faculty of Engineering  ·  [University Name]",
        ],
        "style": "title",
        "notes": (
            "Welcome everyone. My name is Kareem Elewa and today I am presenting my BSc thesis, "
            "titled 'Passive House Compliance Engine'. "
            "This project is a full-stack physics simulation platform that evaluates building-envelope "
            "assemblies against the Passive House standard in real time. "
            "Over the next 22 slides I will walk you through the motivation, the engineering behind "
            "the tool, the results, and the conclusions. "
            "Please hold your questions until the end — I will have a few minutes for Q&A."
        ),
    },
    # ── 2 ──────────────────────────────────────────────────────────────────
    {
        "title": "The Energy Gap & The Goal",
        "subtitle": "Why building energy matters — and what we are missing",
        "bullets": [
            "Buildings account for ~40 % of global final energy consumption (IEA 2023)",
            "Space heating & cooling represent the dominant share in residential stock",
            "Passive House Standard targets ≤ 15 kWh/m²·a specific heating demand",
            "Gap: engineers lack lightweight, instant compliance feedback during early design",
            "Goal: build a web-based simulation engine that closes this feedback gap",
        ],
        "notes": (
            "The fundamental problem is straightforward. Buildings consume enormous amounts of "
            "energy globally, and the majority of that energy is used for heating and cooling. "
            "The Passive House standard is arguably the most rigorous voluntary energy performance "
            "standard in the world — it limits specific heating demand to just 15 kilowatt-hours "
            "per square metre per year. "
            "However, checking compliance requires integrating several coupled physical calculations: "
            "thermal resistance, hygrothermal analysis, summer dynamic response, and annual energy "
            "balance. No single lightweight tool does all of this in the browser. "
            "My goal was to build exactly that tool."
        ),
    },
    # ── 3 ──────────────────────────────────────────────────────────────────
    {
        "title": "Research Question & Scope",
        "subtitle": "What this thesis answers — and what it deliberately does not",
        "bullets": [
            "RQ: Can a single deterministic physics engine verify Passive House compliance "
            "for an arbitrary building envelope assembly, interactively in a web browser?",
            "In scope: opaque envelope parts, thermal bridges (linear ψ-values), "
            "triple-glazed windows, HRV ventilation, climate-zone-dependent solar gains",
            "In scope: winter hygrothermal (Glaser), summer thermal-lag, annual energy balance",
            "Out of scope: HVAC system sizing, embodied carbon, acoustic performance",
            "Out of scope: non-linear transient (finite-difference) wall simulation",
        ],
        "notes": (
            "My research question is whether a deterministic, steady-state-based physics engine "
            "can provide reliable Passive House compliance checks in real time. "
            "The scope is deliberately bounded. I cover opaque envelope elements — walls, roofs, "
            "slabs — plus thermal bridges and windows. I integrate climate-zone data for "
            "12 Egyptian climate zones. "
            "I do not attempt full HVAC system simulation, embodied carbon accounting, or "
            "non-linear transient finite-difference modelling, which would require a completely "
            "different computational approach. "
            "The focus is depth within this scope, not breadth."
        ),
    },
    # ── 4 ──────────────────────────────────────────────────────────────────
    {
        "title": "System Architecture Overview",
        "subtitle": "From IFC model to compliance verdict in one pipeline",
        "bullets": [
            "Front end: Next.js 14 / React with Recharts for interactive visualisations",
            "Back end: Next.js Server Actions — no separate API server required",
            "Database: SQLite via better-sqlite3 (materials, climate zones, projects)",
            "Physics engine: TypeScript modules (core · hygrothermal · annual balance · compliance)",
            "IFC parsing: web-ifc library → layer extraction → thermal property lookup",
            "Output: per-part compliance badges, U-value breakdown, energy demand charts",
        ],
        "notes": (
            "The architecture is a monolithic Next.js 14 application. "
            "Server Actions replace a traditional REST API, which simplifies deployment. "
            "SQLite is the database — it stores material properties, climate zone data, "
            "and project configurations. "
            "The physics engine is a set of pure TypeScript modules with no external "
            "numeric library dependencies. This keeps the bundle small and testable. "
            "IFC files — the open standard for building information models — can be "
            "uploaded and parsed directly in the browser using the web-ifc WASM library, "
            "which then feeds extracted layer data into the same physics engine. "
            "The result is a single-page experience where the user can model a building, "
            "run simulations, and receive compliance feedback all within the browser."
        ),
    },
    # ── 5 ──────────────────────────────────────────────────────────────────
    {
        "title": "IFC Model Parsing & Layer Extraction",
        "subtitle": "Bridging BIM data and the physics engine",
        "bullets": [
            "IFC (Industry Foundation Classes) — ISO 16739 open BIM standard",
            "web-ifc WASM module parses IFC 2x3 / IFC 4 geometry in-browser",
            "Extraction targets: IfcWall, IfcRoof, IfcSlab material layer sets",
            "Each layer mapped to database material via name-matching heuristic",
            "Extracted: thickness (m), λ (W/m·K), ρ (kg/m³), c_p (J/kg·K), μ (–)",
            "Fallback: manual layer entry when IFC material names are unrecognised",
        ],
        "notes": (
            "IFC is the ISO standard file format for building information models. "
            "It encodes not just geometry but also material layer stacks with named layers. "
            "I use the web-ifc library, compiled to WebAssembly, to parse IFC files "
            "entirely in the browser — no server upload needed. "
            "The extractor walks the IFC entity tree looking for IfcMaterialLayerSet "
            "attached to walls, roofs, and slabs. Each layer's declared name is matched "
            "against the materials database. "
            "If a match is found, thermal properties are pulled automatically. "
            "If not, the user is prompted to select or define the material manually. "
            "This hybrid approach handles real-world IFC files gracefully."
        ),
    },
    # ── 6 ──────────────────────────────────────────────────────────────────
    {
        "title": "The Building Envelope Model",
        "subtitle": "Discretising the physical wall as a resistance–capacitance network",
        "bullets": [
            "Envelope modelled as a 1-D layered assembly (ISO 6946)",
            "Nodes placed at every material interface + indoor/outdoor air nodes",
            "Boundary resistances: R_si = 0.13 m²·K/W (vertical wall), R_se = 0.04 m²·K/W",
            "Total thermal resistance: R_T = R_si + Σ(d_i / λ_i) + R_se",
            "U-value: U = 1 / R_T  [W/m²·K]  — primary envelope performance metric",
            "Thermal mass: ρ · c_p · d per layer → governs summer dynamic response",
        ],
        "notes": (
            "The core physical model follows ISO 6946, treating the wall as a "
            "one-dimensional series of thermal resistances. "
            "I place a node at every material interface plus two air nodes — "
            "indoor and outdoor. This gives n+3 nodes for n layers. "
            "Boundary surface resistances R_si and R_se are taken from the standard. "
            "The U-value is simply 1 over the total resistance. "
            "For the summer dynamic model I also track thermal mass — density times "
            "specific heat times thickness — which governs how much energy a layer "
            "can store and how long it delays the peak heat flux. "
            "This same node structure is reused for the hygrothermal analysis."
        ),
    },
    # ── 7 ──────────────────────────────────────────────────────────────────
    {
        "title": "Winter Analysis: Thermal Resistance & U-Value",
        "subtitle": "Checking that the envelope is within the Passive House resistance band",
        "bullets": [
            "Passive House wall target: U ≤ 0.15 W/m²·K  (R_T ≥ 6.67 m²·K/W)",
            "Engine checks R_T against configurable [R_min, R_max] band per part type",
            "Compliance flag 1: rtWithinBand — R_T falls inside the permissible band",
            "Inner surface temperature T_si = T_in − ΔT · (R_si / R_T)",
            "Compliance flag 2: comfortCheck — T_si ≥ T_in − 4.2 K  (ISO 13788 comfort)",
            "Both flags must pass for winter thermal compliance",
        ],
        "notes": (
            "The first winter check is purely thermal. "
            "The engine computes R_T from the layer stack and compares it against "
            "a configurable resistance band. For walls this band is defined around "
            "the Passive House U ≤ 0.15 threshold. "
            "A second check verifies that the inner surface is warm enough for comfort — "
            "ISO 13788 requires the inner surface temperature to stay within 4.2 K of "
            "the indoor air temperature to prevent occupant discomfort from cold radiation. "
            "Both checks must pass for the thermal part of winter compliance. "
            "If either fails, the UI shows an explicit failure reason alongside the computed "
            "R_T and inner surface temperature."
        ),
    },
    # ── 8 ──────────────────────────────────────────────────────────────────
    {
        "title": "Winter Analysis: Hygrothermal Profile (Glaser Method)",
        "subtitle": "EN ISO 13788 — tracing vapor pressure through the wall",
        "bullets": [
            "Indoor RH and T_in → indoor partial vapor pressure p_in (Magnus formula)",
            "Outdoor T_out and assumed RH_out → p_out",
            "Vapor pressure drops proportionally to sd-value (= μ · d) of each layer",
            "Saturation pressure e_s(T) computed at every interface via Magnus equation",
            "Condensation risk: p_v > e_s at any interface → isHygieneSafe = false",
            "Visualised as dual-axis chart: temperature profile + vapor pressure profile",
        ],
        "notes": (
            "Beyond simple thermal resistance, moisture is critical. "
            "Interstitial condensation — water forming inside the wall — can cause "
            "mold, structural damage, and long-term degradation. "
            "The Glaser method, standardised in EN ISO 13788, traces the partial "
            "vapor pressure through the wall and compares it at every interface "
            "to the saturation vapor pressure at the local temperature. "
            "I implement this using the Magnus formula for saturation pressure "
            "because it is accurate over the relevant temperature range and "
            "analytically invertible — important for the dew point calculation. "
            "The vapor pressure drops across each layer proportionally to that "
            "layer's sd-value, which is the diffusion-equivalent air thickness. "
            "If the partial pressure exceeds saturation anywhere, the wall fails hygiene."
        ),
    },
    # ── 9 ──────────────────────────────────────────────────────────────────
    {
        "title": "Winter Analysis: Dew Point & Condensation Risk",
        "subtitle": "Pinpointing risky interfaces with the inverted Magnus formula",
        "bullets": [
            "Dew point T_dp = 243.04 · ln(p/611.2) / (17.625 − ln(p/611.2))  [°C]",
            "Computed at indoor air node and at every layer interface",
            "Risk zone: T_interface < T_dp_indoor  →  condensation possible",
            "Glaser isHygieneSafe = true only if e_s > p_v at every interior interface",
            "Winter compliant if: rtWithinBand AND comfortCheck AND isHygieneSafe",
            "Failure report identifies the interface index and margin below dew point",
        ],
        "notes": (
            "The Magnus formula is algebraically invertible, which means I can compute "
            "the local dew point directly from any known vapor pressure. "
            "I use this in two ways: first, as a quick indoor dew point check — "
            "is any interface colder than the indoor dew point? "
            "Second, within the Glaser analysis I compute the saturation pressure at "
            "the local interface temperature and compare it to the local vapor pressure. "
            "The second check is more rigorous because the dew point varies through "
            "the wall as the vapor pressure itself drops across resistive layers. "
            "A wall passes winter compliance only when all three flags — "
            "resistance band, comfort, and hygiene — are simultaneously true."
        ),
    },
    # ── 10 ─────────────────────────────────────────────────────────────────
    {
        "title": "Summer Analysis: Thermal Lag",
        "subtitle": "How long does the wall delay the peak heat wave?",
        "bullets": [
            "Thermal lag τ = Q_total / q_flux  [hours]",
            "Q_total = Σ(ρ_i · c_p,i · d_i)  accumulated up to the main insulation layer",
            "q_flux = U · ΔT_summer  [W/m²]  — steady-state heat flux drive",
            "Passive House comfort target: τ ≥ 8 hours",
            "Insulation pivot: adding insulation beyond optimum no longer increases lag",
            "Compliance flag: lagCompliant — τ ≥ 8 h",
        ],
        "notes": (
            "Summer performance is about dynamic response, not steady-state resistance. "
            "The key metric is thermal lag — the time delay between the peak outdoor "
            "temperature and the peak indoor heat flux through the wall. "
            "I compute this as the ratio of total stored heat to the steady-state "
            "heat flux. The heat storage accumulates only up to the main insulation "
            "layer, because insulation decouples the outer and inner thermal masses. "
            "Passive House guidelines target a minimum lag of 8 hours so that the "
            "afternoon peak arrives after occupants have gone to sleep and natural "
            "ventilation can purge the heat overnight. "
            "My parametric study, shown in Scenario B, revealed an interesting pivot: "
            "beyond a certain insulation thickness the lag saturates — more insulation "
            "stops helping and you need more dense mass instead."
        ),
    },
    # ── 11 ─────────────────────────────────────────────────────────────────
    {
        "title": "Summer Analysis: Heat Accumulation & Insulation Optimality",
        "subtitle": "Diagnosing whether the thermal mass is placed correctly",
        "bullets": [
            "Heat accumulation Q = Σ(ρ_i · c_p,i · d_i · ΔT)  [J/m²]",
            "massCompliant: Q_total ≥ configurable threshold (default 50 000 J/m²·K)",
            "isInsulationOptimized: insulation layer comes after the main mass layers",
            "Summer fully compliant if: lagCompliant AND massCompliant AND isInsulationOptimized",
            "Engine pinpoints the main insulation layer by minimum λ heuristic",
            "Visualised as cumulative mass bar chart per layer",
        ],
        "notes": (
            "Heat accumulation is the companion check to thermal lag. "
            "While lag tells you when the heat arrives, accumulation tells you "
            "how much the wall can absorb before letting it through. "
            "The isInsulationOptimized flag is an important architectural insight — "
            "for summer performance the insulation should be on the outside, "
            "so that the heavy mass layers are on the inside and can absorb "
            "heat from the room. If a user puts thick insulation on the inside, "
            "the engine flags this as suboptimal even if lag and mass thresholds pass. "
            "Together, these three summer flags give a nuanced picture of "
            "how the envelope will behave during a hot summer day."
        ),
    },
    # ── 12 ─────────────────────────────────────────────────────────────────
    {
        "title": "Annual Energy Balance: Heating Demand",
        "subtitle": "Month-by-month ISO 13790 quasi-steady-state calculation",
        "bullets": [
            "Transmission loss: Q_tr = H_D · ΔT · days · 24  [kWh/month]",
            "Ventilation loss: Q_ve = 0.34 · ACH · V · ΔT · (1 − η_HRV) · days · 24",
            "Solar gain: Q_sol = Σ(A_win · g_value · I_incident · (1 − F_frame))",
            "Internal gain: Q_int = IHG · A_treated · days · 24",
            "Utilisation factor η = f(gain-to-loss ratio) — ISO 13790 monthly method",
            "Specific demand = Σ(η · net monthly demand) / A_treated  [kWh/m²·a]",
        ],
        "notes": (
            "The annual heating demand calculation follows the ISO 13790 monthly "
            "quasi-steady-state method. "
            "Each month I compute transmission and ventilation losses, which depend "
            "on the total heat loss coefficient H_D, the air change rate, "
            "the heat recovery efficiency, and the indoor-outdoor temperature difference. "
            "I then compute solar and internal heat gains from climate zone irradiance "
            "data and user-defined internal gain density. "
            "The utilisation factor — a number between 0 and 1 — accounts for "
            "the fact that when gains exceed losses, not all of the gain is useful. "
            "The result is a specific annual heating demand in kWh per square metre per year. "
            "The Passive House threshold is 15. If the result exceeds 15, "
            "the building fails the annual energy check."
        ),
    },
    # ── 13 ─────────────────────────────────────────────────────────────────
    {
        "title": "Annual Energy Balance: Cooling Demand",
        "subtitle": "Extending the monthly method to summer cooling",
        "bullets": [
            "Same monthly framework, inverted: losses now help, gains now hurt",
            "Cooling utilisation factor η_c = f(loss-to-gain ratio) — dual of heating",
            "ΔT_cooling = T_out − T_setpoint_cooling  (non-zero only when T_out > setpoint)",
            "Net monthly cooling demand = η_c · (Q_sol + Q_int − Q_tr − Q_ve)",
            "Passive House cooling threshold: ≤ 15 kWh/m²·a",
            "Visualised as stacked bar: gains vs losses per month with demand overlay",
        ],
        "notes": (
            "The cooling calculation is conceptually the dual of the heating calculation. "
            "During summer months the outdoor temperature exceeds the cooling setpoint, "
            "so transmission and ventilation become desirable — they remove heat — "
            "while solar and internal gains are the unwanted loads. "
            "I apply a cooling utilisation factor that is the inverse of the heating one: "
            "it penalises situations where there is insufficient natural cooling to "
            "remove the excess gain. "
            "The result is another specific demand figure — this time for cooling — "
            "again compared to the 15 kWh/m²·a Passive House threshold. "
            "For hot-climate countries like Egypt this cooling check is often the "
            "binding constraint, not the heating check."
        ),
    },
    # ── 14 ─────────────────────────────────────────────────────────────────
    {
        "title": "Compliance Check: The Passive House Standard",
        "subtitle": "Aggregating all sub-checks into a single project-level verdict",
        "bullets": [
            "Per-part winter check: U-value band + inner surface comfort + Glaser hygiene",
            "Per-part summer check: thermal lag ≥ 8 h + heat accumulation + insulation position",
            "Project-level: specific heating demand ≤ 15 kWh/m²·a",
            "Project-level: specific cooling demand ≤ 15 kWh/m²·a",
            "Overall compliant = ALL per-part AND both annual energy checks pass",
            "UI shows: green badge (pass), red badge (fail), amber badge (marginal ±5 %)",
        ],
        "notes": (
            "Compliance is hierarchical. "
            "Each envelope part carries its own winter and summer compliance verdict. "
            "A part that fails winter hygiene brings down the whole project even if "
            "annual energy numbers look fine. "
            "At the project level the two annual energy checks — heating and cooling "
            "specific demand — must both pass. "
            "I also implemented an amber marginal zone at ±5 % of threshold. "
            "This tells the engineer 'you are close — a small design change will push "
            "you over or under the threshold.' "
            "The visual language in the interface uses clear green, amber, and red "
            "badges throughout, so the compliance status is never ambiguous."
        ),
    },
    # ── 15 ─────────────────────────────────────────────────────────────────
    {
        "title": "Thermal Bridges & Window Performance",
        "subtitle": "Including point and linear heat loss pathways",
        "bullets": [
            "Linear thermal bridge: H_bridge = Σ(l_k · ψ_k)  [W/K]",
            "Total part heat-loss: H_D = U · A + H_bridge",
            "Effective U = H_D / A  — accounts for bridging penalty",
            "Window: U_w = (U_g · A_g + U_f · A_f + ψ_sp · l_sp) / A_w  [ISO 10077-1]",
            "Solar heat gain: Q_sol = A_w · g_eff · I_incident · (1 − F_frame)",
            "Triple-glazed default: U_g = 0.6, g = 0.5, ψ_spacer = 0.035 W/m·K",
        ],
        "notes": (
            "A real building is not just flat wall panels — it has corners, "
            "window frames, balcony slabs, and other thermal bridges that "
            "short-circuit the insulation. "
            "I model linear thermal bridges using ψ-values (psi-values) — "
            "a conductance per metre of bridge length. "
            "These are summed across all bridges on a part and added to the "
            "U-value-times-area product to give a total heat-loss coefficient. "
            "For windows I implement the ISO 10077-1 composite U-value formula, "
            "which accounts separately for the glazing, the frame, and the "
            "glass-to-frame spacer. "
            "The spacer is often the weakest link in modern triple-glazed windows. "
            "Solar gains through windows are computed using the g-value and "
            "monthly climate irradiance data for each orientation."
        ),
    },
    # ── 16 ─────────────────────────────────────────────────────────────────
    {
        "title": "Climate Zone Integration",
        "subtitle": "12 Egyptian climate zones powering location-aware simulation",
        "bullets": [
            "Database: 12 zones × 12 months × 5 irradiance directions = 720 records",
            "Zones range from Mediterranean coast (zone 1) to deep desert (zone 12)",
            "Monthly avg. outdoor temperature T_out and irradiance (N/E/S/W/Horiz.)",
            "User selects zone; all calculations automatically recalibrate",
            "Heating degree days derived from monthly T_out vs 18 °C base",
            "Critical design condition: Cairo (zone 5) summer peak ~42 °C",
        ],
        "notes": (
            "Egypt spans a dramatic climate range — from the humid Mediterranean "
            "coast in the north to extremely arid desert conditions in the south. "
            "I modelled 12 representative climate zones, each with 12 months of "
            "average outdoor temperature and solar irradiance data for five facade "
            "orientations. "
            "When a user selects their project's climate zone, every calculation — "
            "thermal losses, solar gains, degree days, and cooling loads — "
            "automatically updates. "
            "The most demanding zone for cooling is the deep desert south, "
            "where summer peaks exceed 45 °C. The Mediterranean coast zone is "
            "the most demanding for winter heating. "
            "This climate integration is what makes the engine genuinely applicable "
            "to Egyptian building practice rather than just a theoretical exercise."
        ),
    },
    # ── 17 ─────────────────────────────────────────────────────────────────
    {
        "title": "The Web Interface: Live Simulation",
        "subtitle": "Walking through the user experience",
        "bullets": [
            "Step 1: Upload IFC file or manually configure envelope parts",
            "Step 2: Assign materials from database (λ, ρ, c_p, μ) per layer",
            "Step 3: Set project parameters — climate zone, floor area, ACH, HRV",
            "Step 4: Click 'Run Analysis' → results stream back within < 1 second",
            "Step 5: Inspect per-part badges, temperature profile charts, energy bar charts",
            "Step 6: Adjust layers and re-run iteratively until compliant",
        ],
        "notes": (
            "Let me walk you through what it feels like to use the tool. "
            "The user starts by either uploading an IFC file from their BIM software, "
            "or manually adding envelope parts. "
            "For each part they define the layer stack, selecting materials from "
            "a database of over 60 common Egyptian building materials. "
            "They then set project-level parameters — climate zone, treated floor area, "
            "air change rate, and heat recovery efficiency. "
            "Clicking 'Run Analysis' triggers a Server Action that runs all physics "
            "modules on the server and streams results back in under a second for "
            "typical projects. "
            "The interface then shows colour-coded compliance badges, interactive "
            "temperature and vapor pressure profile charts, and monthly energy bar charts. "
            "The engineer can then adjust layers and re-run immediately, making it "
            "a true iterative design aid."
        ),
    },
    # ── 18 ─────────────────────────────────────────────────────────────────
    {
        "title": "Validation & Testing",
        "subtitle": "Ensuring physical correctness through a layered test strategy",
        "bullets": [
            "Unit tests: 47 tests across core · hygrothermal · compliance · magnus modules",
            "Hand-calculated reference cases verified against ISO 6946 / EN ISO 13788 tables",
            "Scenario A (Winter): 8-node wall, T_in = 20 °C, T_out = −5 °C → U = 0.143 W/m²·K",
            "Scenario B (Summer): 9-run parametric study, lag range 0.16 h → 8.97 h",
            "IFC round-trip test: layer order preservation verified against source file",
            "All tests green on CI (npm run test) with vitest",
        ],
        "notes": (
            "Scientific correctness is non-negotiable in a compliance tool. "
            "I built 47 automated unit tests covering all physics modules. "
            "The most important validation approach was hand-calculating reference "
            "cases using ISO standard tables and comparing them digit-by-digit "
            "to the engine output. "
            "Scenario A — the winter hygrothermal case — uses an 8-layer wall "
            "assembly with indoor conditions of 20 °C and 60 % RH against −5 °C "
            "outdoors. The engine produces a U-value of 0.143 W/m²·K and correctly "
            "identifies zero condensation-risk interfaces for this well-designed wall. "
            "Scenario B is a 9-run parametric study varying concrete thickness and "
            "insulation thickness, which generated the thermal lag curve I will "
            "show in the next slides."
        ),
    },
    # ── 19 ─────────────────────────────────────────────────────────────────
    {
        "title": "Scenario A: Winter Steady-State Results",
        "subtitle": "8-node wall assembly: Gypsum · Concrete · Insulation · OSB · Ext. Plaster",
        "bullets": [
            "Layer stack (inside → outside): Gypsum 15 mm · Concrete 200 mm · "
            "EPS Insulation 150 mm · OSB 12 mm · Ext. Plaster 20 mm",
            "R_T = 6.99 m²·K/W  →  U = 0.143 W/m²·K  ✓ (target ≤ 0.15)",
            "Inner surface T_si = 19.48 °C  →  comfort margin = +3.3 K  ✓",
            "Vapor pressure profile: p_v < e_s at all interfaces  ✓  (Glaser pass)",
            "Winter compliance: PASS (all three flags green)",
            "Critical interface: Concrete/Insulation boundary — lowest e_s margin = +18 Pa",
        ],
        "notes": (
            "Scenario A is the primary winter validation case. "
            "The wall is a classic massive construction with external insulation — "
            "the most common high-performance wall typology in moderate climates. "
            "With 150 mm of EPS and 200 mm of concrete the total thermal resistance "
            "reaches 6.99 square-metre kelvin per watt, giving a U-value of 0.143 — "
            "just below the Passive House threshold of 0.15. "
            "The inner surface stays at 19.48 °C with indoor air at 20 °C — "
            "well above the comfort threshold. "
            "The Glaser analysis shows all vapor pressures below saturation. "
            "The tightest margin is at the concrete-to-insulation interface, "
            "where the saturation pressure exceeds vapor pressure by only 18 Pascals. "
            "This tells the designer that this interface would be the first to "
            "fail if indoor humidity were increased significantly."
        ),
    },
    # ── 20 ─────────────────────────────────────────────────────────────────
    {
        "title": "Scenario B: Summer Dynamic Results",
        "subtitle": "9-run parametric study — concrete thickness vs insulation thickness",
        "bullets": [
            "Run 1–5: concrete 0 → 20 cm (10 cm EPS fixed) → lag grows 0.16 h → 8.97 h",
            "Run 5–9: insulation 10 → 30 cm (20 cm concrete fixed) → lag plateaus at 8.97 h",
            "Insulation pivot: beyond 10 cm EPS, additional insulation gives zero lag benefit",
            "Run 5: τ = 8.97 h ≥ 8 h  ✓  massCompliant ✓  isInsulationOptimized ✓",
            "Key insight: concrete mass drives lag; insulation beyond pivot only saves energy",
            "Practical recommendation: 20 cm concrete + 15 cm EPS is cost-optimal",
        ],
        "notes": (
            "Scenario B demonstrates the parametric capability of the engine. "
            "Runs 1 through 5 hold insulation at 10 centimetres and increase "
            "concrete thickness from zero to 20 centimetres. "
            "The thermal lag rises from a negligible 0.16 hours — essentially "
            "no lag — to 8.97 hours. "
            "Runs 5 through 9 then hold concrete at 20 centimetres and increase "
            "insulation from 10 to 30 centimetres. "
            "The lag stays perfectly flat at 8.97 hours. "
            "This is the insulation pivot point — and it is a direct, observable "
            "consequence of the physics. "
            "Insulation decouples the outer thermal mass from the wall interior. "
            "Once that decoupling is complete, adding more insulation cannot "
            "increase the lag further. "
            "The practical engineering recommendation from this study is to use "
            "20 centimetres of concrete with 15 centimetres of EPS — "
            "an optimal cost-performance combination."
        ),
    },
    # ── 21 ─────────────────────────────────────────────────────────────────
    {
        "title": "Conclusions & Contributions",
        "subtitle": "What was achieved — and what it means for practice",
        "bullets": [
            "Delivered: full-stack Passive House compliance engine, running in-browser",
            "Physics: winter (thermal + Glaser) + summer (lag + mass) + annual energy balance",
            "IFC integration: automated layer extraction from BIM models",
            "Validation: 47 unit tests, two detailed reference scenarios, ISO-conformant results",
            "Climate data: 12 Egyptian zones, enabling nationally relevant design support",
            "Contribution: a free, open, instant tool filling the gap between BIM and compliance",
        ],
        "notes": (
            "Let me summarise what this thesis has delivered. "
            "I built a complete physics simulation engine embedded in a web application "
            "that checks Passive House compliance for opaque envelope assemblies. "
            "The engine covers winter thermal and hygrothermal analysis using the Glaser method, "
            "summer thermal-lag and heat-accumulation analysis, and annual heating and "
            "cooling demand using the ISO 13790 monthly method. "
            "IFC model integration allows automatic extraction of layer data from BIM files. "
            "The tool is validated against ISO standards and hand-calculated reference cases. "
            "With 12 Egyptian climate zones embedded, it is directly applicable to "
            "real-world Egyptian building practice. "
            "The broader contribution is conceptual: showing that a deterministic, "
            "standards-based physics engine can deliver reliable compliance feedback "
            "in under a second, entirely in the browser, without specialised software."
        ),
    },
    # ── 22 ─────────────────────────────────────────────────────────────────
    {
        "title": "Thank You & Questions",
        "subtitle": "Passive House Compliance Engine — BSc Thesis 2026",
        "bullets": [
            "GitHub: [repository URL]",
            "Live demo: [deployment URL]",
            "Contact: kareem.elewa@[university.edu]",
            "",
            "Questions are welcome.",
        ],
        "style": "closing",
        "notes": (
            "Thank you for your attention. "
            "I am happy to take questions. "
            "If you want to explore the engine yourself, the repository and live demo "
            "links are on the slide. "
            "I am particularly interested in feedback on the Glaser condensation model "
            "and on whether the climate zone dataset is representative enough for "
            "Egyptian building practice across all 27 governorates. "
            "Thank you."
        ),
    },
]

# ─── Slide builders ──────────────────────────────────────────────────────────

def build_title_slide(prs, data):
    slide = add_slide(prs)
    set_bg(slide, DARK_BLUE)

    # Full-width gradient-like top rectangle
    add_rect(slide, 0, 0, SLIDE_W, Inches(4.5), MID_BLUE)
    add_rect(slide, 0, 0, SLIDE_W, Inches(0.12), LIGHT_BLUE)  # top accent bar

    # Main title
    add_text(slide, data["title"],
             Inches(0.6), Inches(0.6), Inches(12.1), Inches(1.4),
             font_size=40, bold=True, color=WHITE, align=PP_ALIGN.LEFT)

    # Subtitle
    add_text(slide, data["subtitle"],
             Inches(0.6), Inches(2.0), Inches(12.1), Inches(1.1),
             font_size=22, bold=False, color=LIGHT_BLUE, align=PP_ALIGN.LEFT)

    divider(slide, 3.2, LIGHT_BLUE, 0.05)

    # Info bullets
    y = 3.4
    for bullet in data["bullets"]:
        add_text(slide, bullet,
                 Inches(0.7), Inches(y), Inches(12.0), Inches(0.45),
                 font_size=18, color=WHITE)
        y += 0.42

    footer(slide)
    return slide


def build_closing_slide(prs, data):
    slide = add_slide(prs)
    set_bg(slide, DARK_BLUE)
    add_rect(slide, 0, 0, SLIDE_W, Inches(0.12), LIGHT_BLUE)

    add_text(slide, data["title"],
             Inches(0.6), Inches(1.2), Inches(12.1), Inches(1.4),
             font_size=44, bold=True, color=WHITE, align=PP_ALIGN.CENTER)
    add_text(slide, data["subtitle"],
             Inches(0.6), Inches(2.7), Inches(12.1), Inches(0.7),
             font_size=22, color=LIGHT_BLUE, align=PP_ALIGN.CENTER)

    divider(slide, 3.6, LIGHT_BLUE)

    y = 3.85
    for bullet in data["bullets"]:
        add_text(slide, bullet,
                 Inches(0.6), Inches(y), Inches(12.1), Inches(0.45),
                 font_size=19, color=WHITE, align=PP_ALIGN.CENTER)
        y += 0.44

    footer(slide)
    return slide


def build_content_slide(prs, data, slide_number):
    slide = add_slide(prs)
    set_bg(slide, LIGHT_GRAY)

    add_header_bar(slide, data["title"], data.get("subtitle"))

    # Slide number badge
    add_rect(slide, Inches(12.55), Inches(0.12), Inches(0.65), Inches(0.4), LIGHT_BLUE)
    add_text(slide, str(slide_number),
             Inches(12.55), Inches(0.12), Inches(0.65), Inches(0.4),
             font_size=14, bold=True, color=WHITE, align=PP_ALIGN.CENTER)

    # Content area background
    add_rect(slide, Inches(0.3), Inches(1.5), Inches(12.73), Inches(5.45), WHITE)
    add_rect(slide, Inches(0.3), Inches(1.5), Inches(0.12), Inches(5.45), MID_BLUE)

    # Bullets
    bullets = data.get("bullets", [])
    y = 1.65
    row_h = min(0.65, 5.0 / max(len(bullets), 1))
    for bullet in bullets:
        add_text(slide, f"▸  {bullet}",
                 Inches(0.6), Inches(y), Inches(12.3), Inches(row_h + 0.1),
                 font_size=18, color=DARK_BLUE, align=PP_ALIGN.LEFT)
        y += row_h + 0.02

    footer(slide)
    return slide


# ─── Main ────────────────────────────────────────────────────────────────────

def main():
    prs = Presentation()
    prs.slide_width  = SLIDE_W
    prs.slide_height = SLIDE_H

    notes_lines = []

    for i, data in enumerate(SLIDES):
        slide_number = i + 1
        style = data.get("style", "content")

        if style == "title":
            slide = build_title_slide(prs, data)
        elif style == "closing":
            slide = build_closing_slide(prs, data)
        else:
            slide = build_content_slide(prs, data, slide_number)

        # Collect notes for text file (NOT injected into PPTX)
        notes_lines.append(f"SLIDE {slide_number}: {data['title']}")
        notes_lines.append(data.get("notes", ""))
        notes_lines.append("")  # blank separator

    # Save PPTX
    pptx_path = "Thesis_Defense_Kareem.pptx"
    prs.save(pptx_path)
    pptx_size = os.path.getsize(pptx_path)
    print(f"✓  PPTX saved → {pptx_path}  ({pptx_size:,} bytes)")

    # Save notes text file
    notes_path = "Thesis_Defense_Notes.txt"
    with open(notes_path, "w", encoding="utf-8") as f:
        f.write("\n".join(notes_lines))
    notes_size = os.path.getsize(notes_path)
    print(f"✓  Notes saved → {notes_path}  ({notes_size:,} bytes)")
    print(f"\nSlides generated: {len(SLIDES)}")


if __name__ == "__main__":
    main()
