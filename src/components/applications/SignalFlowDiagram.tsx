import { ArrowDown, ArrowRight } from 'lucide-react';
import type { SignalFlowNode } from '../../types/beginnerApplications';

interface SignalFlowDiagramProps {
  nodes: SignalFlowNode[];
  systemTitle: string;
}

export function SignalFlowDiagram({ nodes, systemTitle }: SignalFlowDiagramProps) {
  return (
    <div
      className="rounded-xl border border-slate-800 bg-[#070b16] p-4 sm:p-5"
      role="region"
      aria-label={`Signal flow diagram for ${systemTitle}`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Signal Journey Diagram
        </span>
        <span className="text-xs text-slate-400">
          Follow left to right from source to destination
        </span>
      </div>

      {/* Desktop / Tablet horizontal flow */}
      <div className="hidden md:flex items-stretch justify-between gap-1.5 overflow-x-auto pb-1">
        {nodes.map((node, index) => (
          <div key={node.id} className="flex flex-1 items-center gap-1.5 min-w-0">
            <div className="flex h-full w-full flex-col justify-between rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-3">
              <div className="font-mono text-[11px] font-semibold text-cyan-400">
                Step {index + 1}
              </div>
              <div className="mt-1 text-sm font-semibold text-white leading-snug">
                {node.label}
              </div>
              <div className="mt-1 text-xs text-slate-300 leading-snug">
                {node.sublabel}
              </div>
            </div>
            {index < nodes.length - 1 && (
              <ArrowRight
                className="h-4 w-4 shrink-0 text-cyan-400"
                aria-hidden="true"
              />
            )}
          </div>
        ))}
      </div>

      {/* Mobile vertical flow */}
      <div className="flex flex-col gap-2 md:hidden">
        {nodes.map((node, index) => (
          <div key={node.id} className="flex flex-col items-center gap-2">
            <div className="w-full rounded-lg border border-slate-800 bg-[#0b1120] px-3.5 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">{node.label}</span>
                <span className="font-mono text-xs text-cyan-400">Step {index + 1}</span>
              </div>
              <div className="mt-1 text-xs text-slate-300">{node.sublabel}</div>
            </div>
            {index < nodes.length - 1 && (
              <ArrowDown className="h-4 w-4 text-cyan-400" aria-hidden="true" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
