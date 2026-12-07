import { ArrowUpRight, BookOpen, FlaskConical, Scale } from 'lucide-react';
import {
  openLabTarget,
  openLessonTarget,
  type NavigateFn,
} from '../../content/resourceNavigation';
import { getFormulaById, getGlossaryTermById } from '../../content/resources';
import { getTradeoffById } from '../../content/tradeoffs/tradeoffRegistry';
import type {
  ResourceLabTarget,
  ResourceLessonTarget,
  ResourceRelatedLinks,
} from '../../types/curriculum';

interface RelatedResourcesFooterProps {
  sourceResourceId: string;
  lessonTarget: ResourceLessonTarget;
  labTarget: ResourceLabTarget;
  related: ResourceRelatedLinks;
  onNavigate: NavigateFn;
  onSelectFormula?: (formulaId: string) => void;
  onSelectGlossaryTerm?: (termId: string) => void;
}

export function RelatedResourcesFooter({
  sourceResourceId,
  lessonTarget,
  labTarget,
  related,
  onNavigate,
  onSelectFormula,
  onSelectGlossaryTerm,
}: RelatedResourcesFooterProps) {
  const relatedFormulas = (related.formulaIds ?? [])
    .map((id) => getFormulaById(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const relatedGlossary = (related.glossaryIds ?? [])
    .map((id) => getGlossaryTermById(id))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));

  const relatedTradeoff = related.tradeoffId ? getTradeoffById(related.tradeoffId) : undefined;

  return (
    <div className="mt-4 border-t border-[#d8e1ed] dark:border-[#303945] pt-3.5">
      <div className="text-[11px] font-semibold text-[#52647b] dark:text-[#8793a3]">
        Related Resources &amp; Learning Connections
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => openLessonTarget(onNavigate, lessonTarget)}
          className="ml-card inline-flex items-center gap-1.5 rounded-md border border-[#c2cfe0] px-2.5 py-1.5 font-medium text-[#066d78] transition-colors hover:border-[#087f8c]/60 hover:text-[#066974] dark:border-[#3e4856] dark:bg-[#202833] dark:text-[#47d3d5] dark:hover:border-[#35c6c8]/60 dark:hover:text-[#f1f4f8] whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Lesson: {lessonTarget.label}</span>
        </button>

        <button
          type="button"
          onClick={() => openLabTarget(onNavigate, labTarget, sourceResourceId)}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#087f8c]/40 bg-[#e3f4f6] px-2.5 py-1.5 font-medium text-[#066974] transition-colors hover:bg-[#d5eef1] dark:border-[#35c6c8]/40 dark:bg-[#35c6c8]/10 dark:text-[#47d3d5] dark:hover:bg-[#35c6c8]/20 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Lab: {labTarget.label}</span>
        </button>

        {relatedTradeoff && (
          <button
            type="button"
            onClick={() => onNavigate('tradeoffs', { tradeoffId: relatedTradeoff.id })}
            className="ml-card inline-flex items-center gap-1.5 rounded-md border border-[#c2cfe0] px-2.5 py-1.5 font-medium text-[#243652] transition-colors hover:border-[#087f8c]/50 hover:text-[#17243a] dark:border-[#3e4856] dark:bg-[#202833] dark:text-[#b5bfcc] dark:hover:border-[#35c6c8]/50 dark:hover:text-[#f1f4f8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Scale className="h-3.5 w-3.5 text-[#087f8c] dark:text-[#47d3d5] shrink-0" aria-hidden="true" />
            <span>Compare: {relatedTradeoff.title}</span>
          </button>
        )}

        {relatedFormulas.map((rf) => (
          <button
            key={rf.id}
            type="button"
            onClick={() => onSelectFormula?.(rf.id)}
            className="ml-panel inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[#344763] transition-colors hover:border-[#c2cfe0] hover:text-[#17243a] dark:bg-[#141920] dark:text-[#b5bfcc] dark:hover:border-[#3e4856] dark:hover:text-[#f1f4f8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Formula: {rf.title}</span>
            <ArrowUpRight className="h-3 w-3 text-[#52647b] dark:text-[#8793a3]" aria-hidden="true" />
          </button>
        ))}

        {relatedGlossary.map((rg) => (
          <button
            key={rg.id}
            type="button"
            onClick={() => onSelectGlossaryTerm?.(rg.id)}
            className="ml-panel inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[#344763] transition-colors hover:border-[#c2cfe0] hover:text-[#17243a] dark:bg-[#141920] dark:text-[#b5bfcc] dark:hover:border-[#3e4856] dark:hover:text-[#f1f4f8] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Concept: {rg.abbreviation ? `${rg.term} (${rg.abbreviation})` : rg.term}</span>
            <ArrowUpRight className="h-3 w-3 text-[#52647b] dark:text-[#8793a3]" aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}
