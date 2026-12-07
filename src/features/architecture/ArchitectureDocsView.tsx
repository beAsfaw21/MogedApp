import type { AppRoute } from '../../components/layout/Navbar';

interface ArchitectureDocsViewProps {
  onNavigate: (route: AppRoute) => void;
}

export function ArchitectureDocsView({ onNavigate }: ArchitectureDocsViewProps) {
  return (
    <div className="moged-container py-5 sm:py-10">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4 sm:pb-6">
        <h1 className="font-display text-[24px] sm:text-[38px] lg:text-[42px] leading-tight font-bold text-slate-900 dark:text-white">
          Platform Architecture, Expansion &amp; Cost Guide
        </h1>
        <p className="mt-2 sm:mt-2.5 max-w-4xl text-[15px] sm:text-[18px] leading-[1.6] sm:leading-[1.7] text-slate-600 dark:text-slate-300">
          Technical blueprint for extending MogedLab with Chapters 5–7, additional ECE subjects, Milestone 5 AI tutoring, and progressive backend storage.
        </p>
      </div>

      <div className="mt-5 sm:mt-8 space-y-5 sm:space-y-8">
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
          {/* 1. How to Add Another Chapter */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-7 min-w-0 break-words">
            <h2 className="font-display text-lg sm:text-2xl font-bold text-slate-900 dark:text-white">
              1. Adding Chapters 5–7 or a New Engineering Subject
            </h2>
            <p className="mt-2.5 sm:mt-3 text-sm sm:text-[17px] leading-[1.65] sm:leading-[1.7] text-slate-600 dark:text-slate-300">
              Chapters are decoupled from UI components through <code className="text-cyan-700 dark:text-cyan-300 break-all sm:break-normal">src/types/curriculum.ts</code> and <code className="text-cyan-700 dark:text-cyan-300 break-all sm:break-normal">src/content/registry/curriculumRegistry.ts</code>. To publish a new chapter:
            </p>
            <ol className="mt-3.5 sm:mt-4 list-decimal space-y-2 sm:space-y-2.5 pl-5 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
              <li>Create a typed <code className="text-cyan-700 dark:text-cyan-300">ChapterModule</code> file in <code className="text-cyan-700 dark:text-cyan-300 break-all sm:break-normal">src/content/chapters/</code> containing its learning objectives, KaTeX equations, derivations, worked examples, and knowledge checks.</li>
              <li>Register the chapter in <code className="text-cyan-700 dark:text-cyan-300 break-all sm:break-normal">CHAPTERS_REGISTRY</code> inside <code className="text-cyan-700 dark:text-cyan-300 break-all sm:break-normal">curriculumRegistry.ts</code>.</li>
              <li>If the chapter introduces a new mathematical domain (such as QAM constellations or matched filter BER), add a pure calculation module in <code className="text-cyan-700 dark:text-cyan-300 break-all sm:break-normal">src/simulation-engine/</code> with accompanying <code className="text-cyan-700 dark:text-cyan-300">node:test</code> unit tests.</li>
            </ol>
          </section>

          {/* 2. AI Integration Strategy */}
          <section className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-7 min-w-0 break-words">
            <h2 className="font-display text-lg sm:text-2xl font-bold text-slate-900 dark:text-white">
              2. Milestone 5 AI Tutor Integration Boundary
            </h2>
            <p className="mt-2.5 sm:mt-3 text-sm sm:text-[17px] leading-[1.65] sm:leading-[1.7] text-slate-600 dark:text-slate-300">
              Live LLM calls are intentionally deferred until Milestone 5. The <code className="text-cyan-700 dark:text-cyan-300 break-all sm:break-normal">src/services/ai/aiTutorService.ts</code> module already implements the provider-independent <code className="text-cyan-700 dark:text-cyan-300">AITutorClient</code> interface:
            </p>
            <ul className="mt-3.5 sm:mt-4 space-y-2 sm:space-y-2.5 text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300">
              <li>• <strong className="text-slate-800 dark:text-white">Zero Frontend Secrets:</strong> API keys never enter browser bundles; Milestone 5 routes requests through an Express <code className="text-cyan-700 dark:text-cyan-300">/api/ai-tutor</code> proxy.</li>
              <li>• <strong className="text-slate-800 dark:text-white">Grounded Context:</strong> Every request attaches active subject, chapter, topic, equation IDs, and live simulation measurements.</li>
              <li>• <strong className="text-slate-800 dark:text-white">Deterministic Math First:</strong> Numerical outputs are computed strictly in <code className="text-cyan-700 dark:text-cyan-300 break-all sm:break-normal">src/simulation-engine/</code>; AI explains observed results rather than fabricating calculations.</li>
            </ul>
          </section>
        </div>

        {/* 3. Deployment & Free-Tier Cost Transparency */}
        <section className="rounded-xl border border-slate-200 bg-white shadow-2xs dark:shadow-none dark:border-slate-800 dark:bg-[#0b1120] p-4 sm:p-7 min-w-0">
          <h2 className="font-display text-lg sm:text-2xl font-bold text-slate-900 dark:text-white">
            3. Deployment &amp; Free-Tier Cost Analysis
          </h2>
          <p className="mt-2.5 sm:mt-3 max-w-4xl text-sm sm:text-[17px] leading-[1.65] sm:leading-[1.7] text-slate-600 dark:text-slate-300">
            MogedLab runs 100% locally without requiring paid external services or credit cards during Chapters 1–4. When scaling to persistent accounts or server-side AI in Milestones 5–6, evaluate these free-tier boundaries:
          </p>

          <div className="mt-4 sm:mt-5 overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-3 pr-4 font-semibold">Service Layer</th>
                  <th className="py-3 pr-4 font-semibold">Free-Tier Limits &amp; Quotas</th>
                  <th className="py-3 pr-4 font-semibold">Card / Storage Limits</th>
                  <th className="py-3 font-semibold">Unexpected Charge Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/80 text-slate-600 dark:text-slate-300">
                <tr>
                  <td className="py-3.5 pr-4 font-medium text-slate-900 dark:text-white">Static Frontend + Browser DSP</td>
                  <td className="py-3.5 pr-4">Unlimited local dev; Cloudflare Pages / Vercel Hobby free static bandwidth</td>
                  <td className="py-3.5 pr-4">No credit card for Hobby/local; zero server compute cost</td>
                  <td className="py-3.5">None locally; monitor commercial bandwidth limits on public launch</td>
                </tr>
                <tr>
                  <td className="py-3.5 pr-4 font-medium text-slate-900 dark:text-white">PostgreSQL + Drizzle ORM (Milestone 6)</td>
                  <td className="py-3.5 pr-4">Neon / Supabase free tier: ~0.5 GB storage, scale-to-zero compute hours</td>
                  <td className="py-3.5 pr-4">No card on free sandbox; pauses after inactivity or row/storage cap</td>
                  <td className="py-3.5">Low if hard-capped; upgrading required beyond 500 MB saved lab snapshots</td>
                </tr>
                <tr>
                  <td className="py-3.5 pr-4 font-medium text-slate-900 dark:text-white">Node/Express API + AI Provider (Milestone 5)</td>
                  <td className="py-3.5 pr-4">Gemini API free tier rate-limited by RPM/TPM; Cloud Run free monthly CPU/request quota</td>
                  <td className="py-3.5 pr-4">Cloud billing account may be required above free tier; set budget alerts</td>
                  <td className="py-3.5">High if unauthenticated AI routes are exposed—enforce rate limits &amp; token caps</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-5 sm:mt-6">
            <button
              type="button"
              onClick={() => onNavigate('laboratory')}
              className="min-h-[44px] w-full sm:w-auto rounded-lg bg-cyan-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-cyan-800 dark:bg-cyan-500 dark:text-slate-950 dark:hover:bg-cyan-400 cursor-pointer"
            >
              Return to Interactive Laboratory
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
