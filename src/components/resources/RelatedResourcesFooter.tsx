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
    <div className="mt-4 border-t border-slate-200 dark:border-slate-800/80 pt-3.5">
      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
        Related Resources &amp; Learning Connections
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => openLessonTarget(onNavigate, lessonTarget)}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-cyan-700 transition-colors hover:border-cyan-600/60 hover:text-cyan-800 dark:border-slate-700 dark:bg-[#070b16] dark:text-cyan-300 dark:hover:border-cyan-500/60 dark:hover:text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Lesson: {lessonTarget.label}</span>
        </button>

        <button
          type="button"
          onClick={() => openLabTarget(onNavigate, labTarget, sourceResourceId)}
          className="inline-flex items-center gap-1.5 rounded-md border border-cyan-600/40 bg-cyan-50 px-2.5 py-1.5 font-medium text-cyan-800 transition-colors hover:bg-cyan-100 dark:border-cyan-500/40 dark:bg-cyan-500/10 dark:text-cyan-200 dark:hover:bg-cyan-500/20 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Lab: {labTarget.label}</span>
        </button>

        {relatedTradeoff && (
          <button
            type="button"
            onClick={() => onNavigate('tradeoffs', { tradeoffId: relatedTradeoff.id })}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 transition-colors hover:border-cyan-600/50 hover:text-slate-900 dark:border-slate-700 dark:bg-[#070b16] dark:text-slate-200 dark:hover:border-cyan-500/50 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Scale className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" aria-hidden="true" />
            <span>Compare: {relatedTradeoff.title}</span>
          </button>
        )}

        {relatedFormulas.map((rf) => (
          <button
            key={rf.id}
            type="button"
            onClick={() => onSelectFormula?.(rf.id)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-700 transition-colors hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-[#060913] dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Formula: {rf.title}</span>
            <ArrowUpRight className="h-3 w-3 text-slate-400 dark:text-slate-500" aria-hidden="true" />
          </button>
        ))}

        {relatedGlossary.map((rg) => (
          <button
            key={rg.id}
            type="button"
            onClick={() => onSelectGlossaryTerm?.(rg.id)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-700 transition-colors hover:border-slate-300 hover:text-slate-900 dark:border-slate-800 dark:bg-[#060913] dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Concept: {rg.abbreviation ? `${rg.term} (${rg.abbreviation})` : rg.term}</span>
            <ArrowUpRight className="h-3 w-3 text-slate-400 dark:text-slate-500" aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}
