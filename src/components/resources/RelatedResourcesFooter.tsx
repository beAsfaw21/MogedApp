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
    <div className="mt-4 border-t border-[var(--ml-border)] pt-3.5">
      <div className="ml-label font-semibold">
        Related Resources &amp; Learning Connections
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => openLessonTarget(onNavigate, lessonTarget)}
          className="ml-chip !min-h-[34px] !px-2.5 !py-1 !text-xs text-[var(--ml-accent-text)] whitespace-nowrap shrink-0"
        >
          <BookOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Lesson: {lessonTarget.label}</span>
        </button>

        <button
          type="button"
          onClick={() => openLabTarget(onNavigate, labTarget, sourceResourceId)}
          className="ml-chip !min-h-[34px] !px-2.5 !py-1 !text-xs text-[var(--ml-accent-text)] whitespace-nowrap shrink-0"
          data-active="true"
        >
          <FlaskConical className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Lab: {labTarget.label}</span>
        </button>

        {relatedTradeoff && (
          <button
            type="button"
            onClick={() => onNavigate('tradeoffs', { tradeoffId: relatedTradeoff.id })}
            className="ml-chip !min-h-[34px] !px-2.5 !py-1 !text-xs whitespace-nowrap shrink-0"
          >
            <Scale className="h-3.5 w-3.5 text-[var(--ml-accent)] shrink-0" aria-hidden="true" />
            <span>Compare: {relatedTradeoff.title}</span>
          </button>
        )}

        {relatedFormulas.map((rf) => (
          <button
            key={rf.id}
            type="button"
            onClick={() => onSelectFormula?.(rf.id)}
            className="ml-chip !min-h-[34px] !px-2.5 !py-1 !text-xs whitespace-nowrap shrink-0"
          >
            <span>Formula: {rf.title}</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[var(--ml-text-muted)]" aria-hidden="true" />
          </button>
        ))}

        {relatedGlossary.map((rg) => (
          <button
            key={rg.id}
            type="button"
            onClick={() => onSelectGlossaryTerm?.(rg.id)}
            className="ml-chip !min-h-[34px] !px-2.5 !py-1 !text-xs whitespace-nowrap shrink-0"
          >
            <span>Concept: {rg.abbreviation ? `${rg.term} (${rg.abbreviation})` : rg.term}</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[var(--ml-text-muted)]" aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
}
