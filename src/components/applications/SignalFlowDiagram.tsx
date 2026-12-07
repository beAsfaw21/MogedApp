import { ArrowDown, ArrowRight } from 'lucide-react';
import type { SignalFlowNode } from '../../types/beginnerApplications';

interface SignalFlowDiagramProps {
  nodes: SignalFlowNode[];
  systemTitle: string;
}

export function SignalFlowDiagram({ nodes, systemTitle }: SignalFlowDiagramProps) {
  return (
    <div
      className="ml-panel rounded-2xl border p-5 sm:p-6"
      role="region"
      aria-label={`Signal flow diagram for ${systemTitle}`}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs sm:text-sm uppercase tracking-wider text-[#066d78] dark:text-[#47d3d5]">
          Signal Journey Diagram
        </span>
        <span className="text-sm text-[#52647b] dark:text-[#b5bfcc]">
          Follow left to right from source to destination
        </span>
      </div>

      {/* Desktop / Tablet horizontal flow */}
      <div className="hidden md:flex items-stretch justify-between gap-2 overflow-x-auto pb-1">
        {nodes.map((node, index) => (
          <div key={node.id} className="flex flex-1 items-center gap-2 min-w-0">
            <div className="ml-card flex h-full w-full flex-col justify-between rounded-xl border px-3.5 py-3.5">
              <div className="font-mono text-xs font-semibold text-[#066d78] dark:text-[#47d3d5]">
                Step {index + 1}
              </div>
              <div className="mt-1.5 text-[15px] font-semibold text-[#17243a] dark:text-[#f1f4f8] leading-snug">
                {node.label}
              </div>
              <div className="mt-1 text-sm text-[#52647b] dark:text-[#b5bfcc] leading-snug">
                {node.sublabel}
              </div>
            </div>
            {index < nodes.length - 1 && (
              <ArrowRight
                className="h-4.5 w-4.5 shrink-0 text-[#087f8c] dark:text-[#47d3d5]"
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
            <div className="ml-card w-full rounded-xl border px-4 py-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-base font-semibold text-[#17243a] dark:text-[#f1f4f8]">{node.label}</span>
                <span className="font-mono text-xs font-semibold text-[#066d78] dark:text-[#47d3d5]">
                  Step {index + 1}
                </span>
              </div>
              <div className="mt-1 text-sm text-[#52647b] dark:text-[#b5bfcc]">{node.sublabel}</div>
            </div>
            {index < nodes.length - 1 && (
              <ArrowDown className="h-4.5 w-4.5 text-[#087f8c] dark:text-[#47d3d5]" aria-hidden="true" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
