import type { AppRoute } from '../../components/layout/Navbar';

interface ArchitectureDocsViewProps {
  onNavigate: (route: AppRoute) => void;
}

export function ArchitectureDocsView({ onNavigate }: ArchitectureDocsViewProps) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="border-b border-slate-800 pb-6">
        <h1 className="moged-page-title text-white">
          Platform Architecture, Growth &amp; Cost Guide
        </h1>
        <p className="mt-2.5 moged-lead text-slate-300">
          Technical guide for expanding MogedLab with Chapters 5–7, new electrical engineering subjects, future AI tutoring, and cloud database storage.
        </p>
      </div>

      <div className="mt-8 space-y-8">
        {/* 1. How to Add Another Chapter */}
        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-6">
          <h2 className="moged-section-title text-white">
            1. Adding Chapters 5–7 or a New Engineering Subject
          </h2>
          <p className="mt-3 moged-body text-slate-300">
            Lesson chapters stay separate from page layout components through{' '}
            <code className="text-cyan-300">src/types/curriculum.ts</code> and{' '}
            <code className="text-cyan-300">src/content/registry/curriculumRegistry.ts</code>. To publish a new chapter:
          </p>
          <ol className="mt-4 list-decimal space-y-2.5 pl-6 moged-body text-slate-300">
            <li>Create a typed <code className="text-cyan-300">ChapterModule</code> file in <code className="text-cyan-300">src/content/chapters/</code> with learning goals, KaTeX equations, derivations, worked examples, and practice questions.</li>
            <li>Register the chapter in <code className="text-cyan-300">CHAPTERS_REGISTRY</code> inside <code className="text-cyan-300">curriculumRegistry.ts</code>.</li>
            <li>If the chapter covers a new math area (such as Quadrature Amplitude Modulation (QAM) constellations or matched-filter Bit Error Rate (BER)), add pure math functions in <code className="text-cyan-300">src/simulation-engine/</code> along with <code className="text-cyan-300">node:test</code> unit tests.</li>
          </ol>
        </section>

        {/* 2. AI Integration Strategy */}
        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-6">
          <h2 className="moged-section-title text-white">
            2. Milestone 5 AI Tutor Integration Design
          </h2>
          <p className="mt-3 moged-body text-slate-300">
            Live AI language model calls are reserved for Milestone 5. The{' '}
            <code className="text-cyan-300">src/services/ai/aiTutorService.ts</code> file already provides the{' '}
            <code className="text-cyan-300">AITutorClient</code> interface so any model provider can plug in cleanly:
          </p>
          <ul className="mt-4 space-y-2.5 moged-body text-slate-300">
            <li>• <strong className="text-white">No Browser Secrets:</strong> API keys never go into browser code; Milestone 5 sends requests through an Express <code className="text-cyan-300">/api/ai-tutor</code> server route.</li>
            <li>• <strong className="text-white">Grounded Context:</strong> Each request includes the active subject, chapter, topic, equation IDs, and current lab measurements.</li>
            <li>• <strong className="text-white">Exact Math First:</strong> All simulation numbers are calculated inside <code className="text-cyan-300">src/simulation-engine/</code>; the AI tutor only explains those real results instead of guessing math.</li>
          </ul>
        </section>

        {/* 3. Deployment & Free-Tier Cost Transparency */}
        <section className="rounded-xl border border-slate-800 bg-[#0b1120] p-6">
          <h2 className="moged-section-title text-white">
            3. Hosting &amp; Free-Tier Cost Overview
          </h2>
          <p className="mt-3 moged-body text-slate-300">
            MogedLab runs 100% locally in your browser without paid services or credit cards for Chapters 1–4. Before adding saved user accounts or server AI later in Milestones 5–6, keep these free-tier limits in mind:
          </p>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse text-left text-[15px] leading-relaxed">
              <thead>
                <tr className="border-b border-slate-800 text-slate-300">
                  <th className="py-3 pr-4 font-semibold">Service Layer</th>
                  <th className="py-3 pr-4 font-semibold">Free-Tier Limits &amp; Quotas</th>
                  <th className="py-3 pr-4 font-semibold">Card / Storage Limits</th>
                  <th className="py-3 font-semibold">Unexpected Charge Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-300">
                <tr>
                  <td className="py-3.5 pr-4 font-semibold text-white">Static Frontend + Browser DSP</td>
                  <td className="py-3.5 pr-4">Unlimited local runs; free static hosting bandwidth on Cloudflare Pages or Vercel Hobby</td>
                  <td className="py-3.5 pr-4">No credit card needed locally or on Hobby; zero server compute cost</td>
                  <td className="py-3.5">None locally; watch bandwidth limits if hosting commercially</td>
                </tr>
                <tr>
                  <td className="py-3.5 pr-4 font-semibold text-white">PostgreSQL + Drizzle ORM (Milestone 6)</td>
                  <td className="py-3.5 pr-4">Neon / Supabase free tier: about 0.5 GB storage, pauses when idle</td>
                  <td className="py-3.5 pr-4">No card needed for free sandbox; stops after storage or activity cap</td>
                  <td className="py-3.5">Low with hard caps; paid plan needed above 500 MB of saved snapshots</td>
                </tr>
                <tr>
                  <td className="py-3.5 pr-4 font-semibold text-white">Node/Express API + AI Provider (Milestone 5)</td>
                  <td className="py-3.5 pr-4">Gemini API free tier with rate limits; Cloud Run monthly free CPU/request quota</td>
                  <td className="py-3.5 pr-4">Billing account may be required above free limits; set budget alerts</td>
                  <td className="py-3.5">High if open AI endpoints lack rate limits—always cap tokens and requests</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-6">
            <button
              type="button"
              onClick={() => onNavigate('laboratory')}
              className="inline-flex min-h-[42px] items-center rounded-lg bg-cyan-500 px-5 py-2.5 moged-control font-semibold text-slate-950 hover:bg-cyan-400 cursor-pointer"
            >
              Return to Interactive Laboratory
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
