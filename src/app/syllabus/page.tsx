'use client';

import { ChevronDown, ChevronRight, HelpCircle, Search } from 'lucide-react';
import { useMemo, useState } from 'react';

import { AuthOnboardingGate } from '@/components/AuthOnboardingGate';
import { useGateBuddy } from '@/context/GateBuddyContext';
import { GATE_CS_SYLLABUS, TOTAL_GATE_TOPICS } from '@/data/gateCsSyllabus';
import { TopicStatus } from '@/types/gatebuddy';

const STATUS_OPTIONS: { id: TopicStatus; short: string; activeCls: string }[] = [
  {
    id: 'not_started',
    short: 'New',
    activeCls: 'bg-stone-700 dark:bg-zinc-600 text-white',
  },
  {
    id: 'in_progress',
    short: 'Studying',
    activeCls: 'bg-amber-500 text-white',
  },
  {
    id: 'revised',
    short: 'Revised',
    activeCls: 'bg-sky-600 text-white',
  },
  {
    id: 'mastered',
    short: 'Mastered',
    activeCls: 'bg-emerald-600 text-white',
  },
];

type FilterMode = 'all' | 'in_progress' | 'revised' | 'mastered';

export default function SyllabusPage() {
  const { profile, topicProgress, topicsMasteredCount, setTopicStatus, incrementTopicPyqs } =
    useGateBuddy();

  const [expanded, setExpanded] = useState<string>('algo');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [showGuide, setShowGuide] = useState(true);

  const filteredSubjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return GATE_CS_SYLLABUS.map((subj) => {
      const matchingTopics = subj.topics.filter((t) => {
        const st: TopicStatus = topicProgress[t.id]?.status ?? 'not_started';
        const matchesFilter = filterMode === 'all' || st === filterMode;
        const matchesQuery =
          !q ||
          t.name.toLowerCase().includes(q) ||
          subj.name.toLowerCase().includes(q) ||
          subj.shortName.toLowerCase().includes(q);
        return matchesFilter && matchesQuery;
      });
      return { ...subj, matchingTopics };
    }).filter((s) => s.matchingTopics.length > 0);
  }, [searchQuery, filterMode, topicProgress]);

  const overallPercent = Math.round((topicsMasteredCount / TOTAL_GATE_TOPICS) * 100);

  return (
    <AuthOnboardingGate>
      {profile && (
        <div className="space-y-4">
      <header className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight">GATE CS Syllabus</h1>
          <p className="text-xs text-stone-500 dark:text-zinc-400">
            Track all 11 subjects, PYQs &amp; Topic Sprint duels
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowGuide((v) => !v)}
          className="inline-flex items-center gap-1 rounded-full border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#15171C] px-2.5 py-1 text-[11px] font-semibold text-stone-600 dark:text-zinc-300">
          <HelpCircle className="w-3.5 h-3.5 text-orange-500" />
          {showGuide ? 'Hide Guide' : 'How it works'}
        </button>
      </header>

      {/* Beginner-friendly Guide Card */}
      {showGuide && (
        <section className="rounded-2xl bg-orange-50/70 dark:bg-orange-950/20 border border-orange-200/80 dark:border-orange-900/50 p-3.5 space-y-1.5">
          <p className="text-xs font-bold text-orange-900 dark:text-orange-300">
            How to use your Syllabus Tracker
          </p>
          <ul className="text-[11px] text-orange-800/90 dark:text-orange-200/80 space-y-1 leading-relaxed">
            <li>
              1. <strong>Expand any subject</strong> below to view its GATE CS topics.
            </li>
            <li>
              2. <strong>Pick a status pill</strong> (New → Studying → Revised → Mastered).
              Marking a topic <strong>Revised</strong> or <strong>Mastered</strong> automatically
              counts toward your Topic Sprint duels!
            </li>
            <li>
              3. Tap <strong>+5 PYQ</strong> whenever you solve Previous Year Questions on a
              topic.
            </li>
          </ul>
        </section>
      )}

      {/* Overall Readiness */}
      <section className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-4">
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold">Overall Readiness (Revised + Mastered)</span>
          <span className="font-mono font-extrabold text-orange-600 dark:text-orange-400">
            {topicsMasteredCount} / {TOTAL_GATE_TOPICS} ({overallPercent}%)
          </span>
        </div>
        <div className="mt-2.5 h-2 w-full rounded-full bg-stone-100 dark:bg-zinc-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-orange-600 dark:bg-orange-500 transition-all duration-500"
            style={{ width: `${overallPercent}%` }}
          />
        </div>
      </section>

      {/* Search & Filter */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search topics (e.g., Deadlocks, SQL, DP)..."
            className="w-full rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-[#15171C] pl-9 pr-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-orange-500"
          />
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'All Topics' },
              { id: 'in_progress', label: 'Studying' },
              { id: 'revised', label: 'Revised' },
              { id: 'mastered', label: 'Mastered' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterMode(f.id)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                filterMode === f.id
                  ? 'bg-stone-900 dark:bg-stone-100 text-stone-50 dark:text-stone-900'
                  : 'bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 text-stone-600 dark:text-zinc-400'
              }`}>
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Subjects List */}
      <div className="space-y-2.5">
        {filteredSubjects.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-6 text-center">
            <p className="text-xs text-stone-500 dark:text-zinc-400">
              No topics match your current filter.
            </p>
          </div>
        ) : (
          filteredSubjects.map((subj) => {
            const isOpen = Boolean(searchQuery.trim()) || filterMode !== 'all' || expanded === subj.id;
            const doneCount = subj.topics.filter((t) => {
              const st = topicProgress[t.id]?.status;
              return st === 'revised' || st === 'mastered';
            }).length;

            return (
              <div
                key={subj.id}
                className="rounded-2xl bg-white dark:bg-[#15171C] border border-stone-200 dark:border-zinc-800 p-3.5">
                <button
                  type="button"
                  onClick={() => setExpanded(expanded === subj.id ? '' : subj.id)}
                  className="w-full flex items-center gap-3 text-left">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: subj.color }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm truncate">{subj.name}</p>
                    <p className="text-[11px] text-stone-500 dark:text-zinc-400">
                      {subj.targetWeightage} · {doneCount}/{subj.topics.length} completed
                    </p>
                  </div>
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-stone-400" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-stone-400" />
                  )}
                </button>

                {isOpen && (
                  <div className="mt-3 divide-y divide-stone-100 dark:divide-zinc-800">
                    {subj.matchingTopics.map((topic) => {
                      const prog = topicProgress[topic.id];
                      const status: TopicStatus = prog?.status ?? 'not_started';
                      const pyqs = prog?.pyqsSolved ?? 0;
                      const mins = prog?.minutesStudied ?? 0;

                      return (
                        <div key={topic.id} className="py-3 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-semibold leading-snug">{topic.name}</p>
                              <p className="text-[11px] font-mono text-stone-500 dark:text-zinc-400 mt-0.5">
                                {(mins / 60).toFixed(1)}h studied · {pyqs} PYQs
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void incrementTopicPyqs(subj.id, topic.id, 5)}
                              className="shrink-0 px-2.5 py-1 rounded-lg bg-stone-100 dark:bg-zinc-800 text-[11px] font-bold hover:bg-stone-200 dark:hover:bg-zinc-700">
                              +5 PYQ
                            </button>
                          </div>

                          {/* Explicit 4-step status picker */}
                          <div className="grid grid-cols-4 gap-1 p-0.5 rounded-xl bg-stone-100 dark:bg-zinc-900">
                            {STATUS_OPTIONS.map((opt) => {
                              const selected = status === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => void setTopicStatus(subj.id, topic.id, opt.id)}
                                  className={`py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                                    selected
                                      ? opt.activeCls
                                      : 'text-stone-500 dark:text-zinc-400 hover:text-stone-800 dark:hover:text-zinc-200'
                                  }`}>
                                  {opt.short}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
      )}
    </AuthOnboardingGate>
  );
}
