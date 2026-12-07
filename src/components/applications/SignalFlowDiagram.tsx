import { ArrowDown, ArrowRight } from 'lucide-react';
import type { SignalFlowNode } from '../../types/beginnerApplications';

interface SignalFlowDiagramProps {
  nodes: SignalFlowNode[];
  systemTitle: string;
}

export function SignalFlowDiagram({ nodes, systemTitle }: SignalFlowDiagramProps) {
  return (
    <div
      className="rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6 dark:border-slate-800 dark:bg-[#070b16]"
      role="region"
      aria-label={`Signal flow diagram for ${systemTitle}`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs sm:text-sm uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
          Signal Journey Diagram
        </span>
        <span className="text-sm text-slate-600 dark:text-slate-300">
          Follow left to right from source to destination
        </span>
      </div>

      {/* Desktop / Tablet horizontal flow */}
      <div className="hidden md:flex items-stretch justify-between gap-2 overflow-x-auto pb-1">
        {nodes.map((node, index) => (
          <div key={node.id} className="flex flex-1 items-center gap-2 min-w-0">
            <div className="flex h-full w-full flex-col justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-3.5 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
              <div className="font-mono text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                Step {index + 1}
              </div>
              <div className="mt-1.5 text-[15px] font-semibold text-slate-900 dark:text-white leading-snug">
                {node.label}
              </div>
              <div className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-snug">
                {node.sublabel}
              </div>
            </div>
            {index < nodes.length - 1 && (
              <ArrowRight
                className="h-4.5 w-4.5 shrink-0 text-cyan-700 dark:text-cyan-400"
                aria-hidden="true"
              />
            )}
          </div>
        ))}
      </div>

      {/* Mobile vertical flow */}
      <div className="flex flex-col gap-2.5 md:hidden">
        {nodes.map((node, index) => (
          <div key={node.id} className="flex flex-col items-center gap-2">
            <div className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-2xs dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-none">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-semibold text-slate-900 dark:text-white">{node.label}</span>
                <span className="font-mono text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                  Step {index + 1}
                </span>
              </div>
              <div className="mt-1 text-sm text-slate-600 dark:text-slate-300">{node.sublabel}</div>
            </div>
            {index < nodes.length - 1 && (
              <ArrowDown className="h-4.5 w-4.5 text-cyan-700 dark:text-cyan-400" aria-hidden="true" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
