import type { AppRoute } from './Navbar';

interface FooterProps {
  onNavigate: (route: AppRoute, options?: { chapterId?: string }) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-slate-800/80 bg-[#050811] py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="font-display text-xl font-bold tracking-tight text-white">
              MogedLab <span className="font-normal text-cyan-400">(ሞገድ)</span>
            </div>
            <p className="mt-3 max-w-lg moged-body text-slate-400">
              ሞገድ means &ldquo;wave.&rdquo; MogedLab helps engineering students learn signal and communication theory in clear English, see waveforms update live, and test real communication systems step by step.
            </p>
          </div>

          <div>
            <h3 className="font-display text-base font-semibold text-slate-200">Learning Tools</h3>
            <ul className="mt-3 space-y-2.5 text-[15px] text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('chapters')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer text-left"
                >
                  Digital Communications Chapters
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('laboratory')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer text-left"
                >
                  Interactive Laboratory
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('media-lab')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer text-left"
                >
                  Real-World Media Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('tradeoffs')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer text-left"
                >
                  Engineering Trade-off Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('applications')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer text-left"
                >
                  Engineering Applications
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('assessments')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer text-left"
                >
                  Chapter Quizzes &amp; Review
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-base font-semibold text-slate-200">Reference &amp; Docs</h3>
            <ul className="mt-3 space-y-2.5 text-[15px] text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('resources')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer text-left"
                >
                  Formulas, Glossary &amp; Library
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('architecture')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer text-left"
                >
                  System Architecture &amp; Expansion
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('architecture')}
                  className="hover:text-cyan-300 transition-colors cursor-pointer text-left"
                >
                  Free Browser-Based Setup
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-slate-800/70 pt-6 moged-support text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>MogedLab (ሞገድ) — Interactive Engineering Learning &amp; Simulation Platform.</p>
          <p>Runs locally in your browser with accurate math and zero paid external services.</p>
        </div>
      </div>
    </footer>
  );
}
