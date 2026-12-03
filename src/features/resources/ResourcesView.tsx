import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { MathFormula } from '../../components/ui/MathFormula';
import { formulaReferenceItems, glossaryTerms } from '../../content/resources';
import type { FormulaReferenceItem } from '../../types/curriculum';

export function ResourcesView() {
  const [category, setCategory] = useState<'all' | FormulaReferenceItem['category']>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredFormulas = useMemo(() => {
    if (category === 'all') return formulaReferenceItems;
    return formulaReferenceItems.filter((f) => f.category === category);
  }, [category]);

  const filteredGlossary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return glossaryTerms;
    return glossaryTerms.filter(
      (g) =>
        g.term.toLowerCase().includes(q) ||
        g.definition.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <h1 className="font-display text-3xl font-bold text-white">
          Learning Resources &amp; Formula Reference
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
          Quick-access engineering formulas rendered with KaTeX alongside a searchable communications glossary for exam revision and laboratory verification.
        </p>
      </div>

      {/* Formula Reference Section */}
      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-xl font-bold text-white">Core Equation Sheet</h2>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-900 p-1">
            {[
              { id: 'all', label: 'All' },
              { id: 'signals', label: 'Signals' },
              { id: 'fourier', label: 'Fourier' },
              { id: 'hilbert', label: 'Hilbert / I-Q' },
              { id: 'amplitude-modulation', label: 'AM' },
              { id: 'angle-modulation', label: 'FM / PM' },
              { id: 'noise', label: 'AWGN & SNR' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setCategory(tab.id as 'all' | FormulaReferenceItem['category'])
                }
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === tab.id
                    ? 'bg-cyan-500 text-slate-950 font-semibold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {filteredFormulas.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-800 bg-[#0b1120] p-5"
            >
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-semibold text-white text-sm">{item.title}</span>
                <span className="font-mono text-cyan-400 uppercase">{item.chapterId.replace('dc-', '')}</span>
              </div>
              <div className="my-3 overflow-x-auto rounded-lg bg-[#060913] px-4 py-3">
                <MathFormula latex={item.latex} displayMode />
              </div>
              <p className="text-xs leading-relaxed text-slate-400">{item.notes}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Glossary Section */}
      <section className="mt-14 border-t border-slate-800 pt-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display text-xl font-bold text-white">
            Engineering Terminology Glossary
          </h2>

          <div className="relative w-full sm:w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search terms (e.g. Hilbert, AWGN)..."
              aria-label="Search glossary terms"
              className="w-full rounded-lg border border-slate-700 bg-[#0b1120] py-2 pr-3 pl-9 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {filteredGlossary.map((g) => (
            <div
              key={g.id}
              className="rounded-xl border border-slate-800 bg-[#0b1120] p-5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-base font-semibold text-white">{g.term}</h3>
                {g.symbol && (
                  <span className="font-mono text-xs text-cyan-400">{g.symbol}</span>
                )}
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">{g.definition}</p>
              {g.formulaLatex && (
                <div className="mt-3 rounded bg-[#060913] px-3 py-2">
                  <MathFormula latex={g.formulaLatex} />
                </div>
              )}
            </div>
          ))}
          {filteredGlossary.length === 0 && (
            <div className="col-span-full rounded-xl border border-slate-800 bg-[#0b1120] p-8 text-center text-sm text-slate-400">
              No glossary terms match "{searchQuery}".
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
