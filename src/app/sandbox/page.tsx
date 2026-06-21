'use client';

import Link from 'next/link';
import { ArrowLeft, FlaskConical } from 'lucide-react';
import VentilationPlayground from '../../components/playgrounds/VentilationPlayground';
import ThermalMassPlayground from '../../components/playgrounds/ThermalMassPlayground';
import MagnusPlayground from '../../components/playgrounds/MagnusPlayground';

export default function SandboxPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#0d1520]">
      {/* Header */}
      <header className="sticky top-0 z-20 flex shrink-0 items-center justify-between border-b border-slate-700 bg-slate-900/80 px-6 py-3 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <FlaskConical size={22} className="text-violet-400" />
          <div>
            <h1 className="text-sm font-bold text-slate-100 leading-none">
              Physics Sandbox
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Interactive parametric playground — BSc 2026
            </p>
          </div>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-600 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-blue-500 hover:text-blue-300 active:bg-slate-700"
        >
          <ArrowLeft size={13} />
          Back to Engine
        </Link>
      </header>

      {/* Content */}
      <main className="mx-auto w-full max-w-3xl space-y-12 p-6">
        {/* Section 1 — Ventilation */}
        <section>
          <div className="mb-6">
            <h2 className="text-lg font-bold text-slate-100">
              Ventilation &amp; HRV Playground
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Explore how airtightness (n50) and heat-recovery ventilation efficiency affect
              annual heating demand against the Passivhaus 15 kWh/m²a limit.
              All calculations run client-side in real time.
            </p>
          </div>
          <VentilationPlayground />
        </section>

        <hr className="border-slate-700/60" />

        {/* Section 2 — Thermal Mass */}
        <section>
          <div className="mb-6">
            <h2 className="text-lg font-bold text-slate-100">
              Thermal Mass &amp; Summer Lag Playground
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Explore how concrete core thickness drives the peak-heat time delay (thermal lag).
              Observe the insulation independence phenomenon — the insulation slider has no
              effect on lag, only the concrete mass matters.
              All calculations run client-side in real time.
            </p>
          </div>
          <ThermalMassPlayground />
        </section>

        <hr className="border-slate-700/60" />

        {/* Section 3 — Magnus Formula */}
        <section>
          <div className="mb-6">
            <h2 className="text-lg font-bold text-slate-100">
              Magnus Formula Playground
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Explore saturation vapor pressure, dew point, and condensation risk using the
              Magnus–Tetens formula (Alduchov &amp; Eskridge 1996). Adjust temperature and
              relative humidity to see how e_actual approaches e_sat and where condensation forms.
              All calculations run client-side in real time.
            </p>
          </div>
          <MagnusPlayground />
        </section>
      </main>
    </div>
  );
}
