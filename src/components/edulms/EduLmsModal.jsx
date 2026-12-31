import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Circle, Info, Sparkles, X } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import {
  EDU_LMS_COURSES,
  NEXT_EDU_LMS_LEVEL,
  areAllStepsCompleted,
} from '../../data/edulmsCourses';

const QUICK_COMPLETE_LEVELS = new Set(['Evangelist 1', 'Evangelist 2']);

const NO_COURSE_TITLES = new Set([
  'deacon',
  'deaconess',
  'deacon/deaconess',
  'missionary',
  'elder',
]);

const NO_COURSE_AGE_GROUPS = new Set([
  'elementary',
  'preschool',
  'elementary preschool',
  'elementary/preschool',
]);

function computeAge(birthDate) {
  if (!birthDate) return '—';
  const dob = new Date(birthDate);
  if (Number.isNaN(dob.getTime())) return '—';
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age -= 1;
  return age;
}

function getRestrictedCourseNotice(member) {
  const rawTitle = (member?.title || '').trim();
  const normalizedTitle = rawTitle.toLowerCase();

  const rawAgeGroup = (
    member?.age_group ||
    member?.ageGroup ||
    member?.group_name ||
    ''
  ).trim();
  const normalizedAgeGroup = rawAgeGroup.toLowerCase();

  if (
    NO_COURSE_AGE_GROUPS.has(normalizedAgeGroup) ||
    normalizedAgeGroup.includes('elementary') ||
    normalizedAgeGroup.includes('preschool')
  ) {
    return {
      title: 'No available courses for this age group.',
      subtitle: 'God bless you po.',
    };
  }

  if (!rawTitle || normalizedTitle === 'none') {
    return {
      title:
        'Please request to enroll or re-enroll this member first, then update their EduLMS title level.',
      subtitle: 'God bless you po.',
    };
  }

  if (NO_COURSE_TITLES.has(normalizedTitle)) {
    return {
      title: 'No available courses for this title level.',
      subtitle: null,
    };
  }

  return null;
}

export default function EduLmsModal({ member, onClose, onSaved }) {
  const restrictedNotice = useMemo(
    () => getRestrictedCourseNotice(member),
    [member]
  );

  const [courseLevel, setCourseLevel] = useState(member?.title || 'NMSchool');
  const steps = useMemo(() => {
    if (restrictedNotice) return [];
    return EDU_LMS_COURSES[courseLevel] || [];
  }, [courseLevel, restrictedNotice]);

  const isQuickCompleteCourse = QUICK_COMPLETE_LEVELS.has(courseLevel);

  const [activeTab, setActiveTab] = useState('1');
  const [progressMap, setProgressMap] = useState({});
  const [selectedTopicKey, setSelectedTopicKey] = useState(null);
  const [quickMarked, setQuickMarked] = useState(false);
  const [completedDate, setCompletedDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [teacherName, setTeacherName] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [upgradeNotice, setUpgradeNotice] = useState('');

  useEffect(() => {
    setCourseLevel(member?.title || 'None');
    setActiveTab('1');
    setSelectedTopicKey(null);
    setQuickMarked(false);
    setUpgradeNotice('');
    setErrorMsg('');
  }, [member?.id, member?.title]);

  useEffect(() => {
    let cancelled = false;
    async function loadProgress() {
      if (!member?.id || restrictedNotice || steps.length === 0) {
        setProgressMap({});
        return;
      }

      const { data, error } = await supabase
        .from('edulms_progress')
        .select('topic_code, completed_date, teacher_name, is_completed')
        .eq('member_id', member.id)
        .eq('course_level', courseLevel);

      if (cancelled) return;
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      const nextMap = {};
      (data || []).forEach((row) => {
        nextMap[row.topic_code] = row;
      });
      setProgressMap(nextMap);
    }
    loadProgress();
    return () => {
      cancelled = true;
    };
  }, [member?.id, courseLevel, restrictedNotice, steps.length]);

  const visibleSteps = useMemo(() => {
    if (activeTab === 'All') return steps;
    const stepNum = Number(activeTab);
    return steps.filter((s) => s.step === stepNum);
  }, [activeTab, steps]);

  const activeStepObj = useMemo(() => {
    if (activeTab === 'All') return null;
    return steps.find((s) => s.step === Number(activeTab)) || null;
  }, [activeTab, steps]);

  const isStepCompleted = (stepObj) =>
    stepObj.topics.length > 0 &&
    stepObj.topics.every((t) => Boolean(progressMap[t.code]?.is_completed));

  const toggleTopicEditor = (stepNum, topic) => {
    const key = `${stepNum}:${topic.code}`;
    if (selectedTopicKey === key) {
      setSelectedTopicKey(null);
      setQuickMarked(false);
      return;
    }
    const existing = progressMap[topic.code];
    setSelectedTopicKey(key);
    setQuickMarked(Boolean(existing?.is_completed));
    setCompletedDate(existing?.completed_date || new Date().toISOString().slice(0, 10));
    setTeacherName(existing?.teacher_name || '');
    setErrorMsg('');
  };

  const handleSaveTopic = async (e, stepNum, topic) => {
    e.preventDefault();

    if (isQuickCompleteCourse) {
      if (!quickMarked) {
        setErrorMsg('I-click muna ang Complete button bago mag-Save.');
        return;
      }
    } else if (!teacherName.trim()) {
      setErrorMsg('Pakilagay ang Name of Teacher.');
      return;
    }

    setSaving(true);
    setErrorMsg('');

    const existing = progressMap[topic.code];
    const resolvedCompletedDate = isQuickCompleteCourse
      ? existing?.completed_date || new Date().toISOString().slice(0, 10)
      : completedDate;
    const resolvedTeacherName = isQuickCompleteCourse
      ? existing?.teacher_name?.trim() || 'Quick Complete'
      : teacherName.trim();

    const payload = {
      member_id: member.id,
      course_level: courseLevel,
      step_number: stepNum,
      topic_code: topic.code,
      completed_date: resolvedCompletedDate,
      teacher_name: resolvedTeacherName,
      is_completed: true,
      updated_at: new Date().toISOString(),
    };

    const { error } = await supabase
      .from('edulms_progress')
      .upsert(payload, { onConflict: 'member_id,course_level,topic_code' });

    if (error) {
      setSaving(false);
      setErrorMsg(error.message);
      return;
    }

    const nextProgressMap = {
      ...progressMap,
      [topic.code]: payload,
    };
    setProgressMap(nextProgressMap);
    setSelectedTopicKey(null);
    setQuickMarked(false);

    const nextLevel = NEXT_EDU_LMS_LEVEL[courseLevel];
    if (nextLevel && areAllStepsCompleted(steps, nextProgressMap)) {
      const { error: upgradeError } = await supabase
        .from('members')
        .update({ title: nextLevel })
        .eq('id', member.id);

      setSaving(false);
      if (upgradeError) {
        setErrorMsg(upgradeError.message);
        onSaved?.();
        return;
      }

      setCourseLevel(nextLevel);
      setActiveTab('1');
      setProgressMap({});
      setUpgradeNotice(
        `All Steps completed! ${member?.full_name || member?.name} upgraded to ${nextLevel}.`
      );
      onSaved?.();
      return;
    }

    setSaving(false);
    onSaved?.();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs">
      {/* Pahaba / Portrait-style Card */}
      <div className="flex h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] text-[var(--wt-text)] shadow-xl">
        {/* Top Header */}
        <div className="flex shrink-0 items-start justify-between gap-2 border-b border-[var(--wt-border)] px-4 py-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="truncate text-sm font-bold text-[var(--wt-navy)] dark:text-white">
                {member?.full_name || member?.name}
              </h3>
              {!restrictedNotice && activeStepObj && isStepCompleted(activeStepObj) && (
                <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                  Step {activeStepObj.step} Completed
                </span>
              )}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-[var(--wt-muted)]">
              <span className="rounded bg-[var(--wt-bg)] px-1.5 py-0.5">
                Age: {computeAge(member?.birth_date)}
              </span>
              <span className="rounded bg-[var(--wt-bg)] px-1.5 py-0.5">
                Group: {member?.group_name || member?.age_group || '—'}
              </span>
              <span className="rounded bg-[var(--wt-primary)]/15 px-1.5 py-0.5 font-semibold text-[var(--wt-primary)]">
                Level: {member?.title || 'None'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-lg p-1 text-[var(--wt-muted)] hover:bg-[var(--wt-bg)] hover:text-[var(--wt-text)]"
            aria-label="Close EduLMS"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* If restricted (Elementary/Preschool, None, Deacon/Deaconess, Missionary, Elder) */}
        {restrictedNotice ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--wt-primary)]/10 text-[var(--wt-primary)]">
              <Info className="h-6 w-6" />
            </div>
            <p className="max-w-xs text-sm font-semibold leading-relaxed text-[var(--wt-text)]">
              {restrictedNotice.title}
            </p>
            {restrictedNotice.subtitle && (
              <p className="mt-2 text-xs font-medium text-[var(--wt-muted)]">
                {restrictedNotice.subtitle}
              </p>
            )}
            <button
              type="button"
              onClick={onClose}
              className="mt-6 rounded-xl bg-[var(--wt-primary)] px-5 py-2 text-xs font-semibold text-white transition hover:opacity-90"
            >
              Close
            </button>
          </div>
        ) : (
          <>
            {/* Side-by-side Scrollable Step Tabs Banner (Laging Visible) */}
            <div className="shrink-0 border-b border-[var(--wt-border)] bg-[var(--wt-bg)]">
              <div className="flex w-full items-center gap-1.5 overflow-x-auto px-3 py-2">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('All');
                    setSelectedTopicKey(null);
                    setQuickMarked(false);
                  }}
                  className={`shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    activeTab === 'All'
                      ? 'bg-[var(--wt-primary)] text-white'
                      : 'border border-[var(--wt-border)] bg-[var(--wt-card)] hover:border-[var(--wt-primary)]'
                  }`}
                >
                  All
                </button>
                {steps.map((s) => {
                  const done = isStepCompleted(s);
                  const active = activeTab === String(s.step);
                  return (
                    <button
                      key={s.step}
                      type="button"
                      onClick={() => {
                        setActiveTab(String(s.step));
                        setSelectedTopicKey(null);
                        setQuickMarked(false);
                      }}
                      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                        active
                          ? 'bg-[var(--wt-primary)] text-white'
                          : 'border border-[var(--wt-border)] bg-[var(--wt-card)] hover:border-[var(--wt-primary)]'
                      }`}
                    >
                      <span>Step {s.step}</span>
                      {done && <CheckCircle2 className="h-3 w-3 text-emerald-400" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {upgradeNotice && (
              <div className="mx-3 mt-2 flex shrink-0 items-center gap-1.5 rounded-xl border border-emerald-600/30 bg-emerald-600/10 px-3 py-2 text-[11px] font-semibold text-emerald-600">
                <Sparkles className="h-3.5 w-3.5 shrink-0" />
                <span>{upgradeNotice}</span>
              </div>
            )}

            {errorMsg && (
              <div className="mx-3 mt-2 shrink-0 rounded-xl border border-[#E5484D]/30 bg-[#E5484D]/10 px-3 py-1.5 text-[11px] font-medium text-[#E5484D]">
                {errorMsg}
              </div>
            )}

            {/* Vertical Scrollable Topics Body */}
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overflow-x-hidden px-3 py-3">
              {visibleSteps.map((stepObj) => {
                const done = isStepCompleted(stepObj);
                const completedCount = stepObj.topics.filter(
                  (t) => progressMap[t.code]?.is_completed
                ).length;

                return (
                  <div
                    key={stepObj.step}
                    className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] p-2.5"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-xs font-bold text-[var(--wt-navy)] dark:text-white">
                          {stepObj.title}
                        </h4>
                        <span className="text-[10px] text-[var(--wt-muted)]">
                          ({completedCount}/{stepObj.topics.length})
                        </span>
                      </div>
                      {done && (
                        <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          Step {stepObj.step} Completed
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      {stepObj.topics.map((topic) => {
                        const saved = progressMap[topic.code]?.is_completed;
                        const key = `${stepObj.step}:${topic.code}`;
                        const isOpen = selectedTopicKey === key;

                        return (
                          <div
                            key={topic.code}
                            className="overflow-hidden rounded-lg border border-[var(--wt-border)] bg-[var(--wt-card)]"
                          >
                            <button
                              type="button"
                              onClick={() => toggleTopicEditor(stepObj.step, topic)}
                              className="flex w-full items-start justify-between gap-2 px-3 py-2 text-left transition hover:bg-[var(--wt-bg)]/60"
                            >
                              <div className="min-w-0 flex-1">
                                <p className="text-[10px] font-semibold text-[var(--wt-muted)]">
                                  {topic.code} · [{topic.category}]
                                </p>
                                <p className="text-xs font-medium leading-snug text-[var(--wt-text)]">
                                  {topic.title}
                                </p>
                                {!isQuickCompleteCourse &&
                                  saved &&
                                  progressMap[topic.code]?.teacher_name && (
                                    <p className="mt-0.5 text-[10px] text-emerald-600">
                                      Teacher: {progressMap[topic.code].teacher_name} ·{' '}
                                      {progressMap[topic.code].completed_date}
                                    </p>
                                  )}
                              </div>
                              {saved ? (
                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                              ) : (
                                <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[var(--wt-muted)]" />
                              )}
                            </button>

                            {isOpen && (
                              <form
                                onSubmit={(e) => handleSaveTopic(e, stepObj.step, topic)}
                                className="space-y-2.5 border-t border-[var(--wt-border)] bg-[var(--wt-bg)] px-3 py-2.5"
                              >
                                <p className="text-[11px] font-bold text-[var(--wt-primary)]">
                                  Mark to Finish
                                </p>

                                {isQuickCompleteCourse ? (
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setQuickMarked(true);
                                        setErrorMsg('');
                                      }}
                                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                                        quickMarked
                                          ? 'border-emerald-600 bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                                          : 'border-[var(--wt-border)] bg-[var(--wt-card)] text-[var(--wt-text)] hover:border-emerald-600'
                                      }`}
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      <span>{quickMarked ? 'Completed' : 'Complete'}</span>
                                    </button>

                                    <div className="flex justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setSelectedTopicKey(null);
                                          setQuickMarked(false);
                                        }}
                                        className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-card)] px-2.5 py-1 text-xs font-semibold"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="submit"
                                        disabled={saving}
                                        className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                                      >
                                        {saving ? 'Saving...' : 'Save'}
                                      </button>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <div className="grid gap-2 sm:grid-cols-2">
                                      <label className="text-[11px]">
                                        <span className="mb-1 block text-[var(--wt-muted)]">
                                          Date Completed
                                        </span>
                                        <input
                                          type="date"
                                          value={completedDate}
                                          onChange={(e) => setCompletedDate(e.target.value)}
                                          required
                                          className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-card)] px-2 py-1 text-xs"
                                        />
                                      </label>
                                      <label className="text-[11px]">
                                        <span className="mb-1 block text-[var(--wt-muted)]">
                                          Name of Teacher
                                        </span>
                                        <input
                                          type="text"
                                          value={teacherName}
                                          onChange={(e) => setTeacherName(e.target.value)}
                                          placeholder="Enter teacher's name"
                                          required
                                          className="w-full rounded-lg border border-[var(--wt-border)] bg-[var(--wt-card)] px-2 py-1 text-xs"
                                        />
                                      </label>
                                    </div>
                                    <div className="flex justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedTopicKey(null)}
                                        className="rounded-lg border border-[var(--wt-border)] bg-[var(--wt-card)] px-2.5 py-1 text-xs font-semibold"
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="submit"
                                        disabled={saving}
                                        className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                                      >
                                        {saving ? 'Saving...' : 'Save'}
                                      </button>
                                    </div>
                                  </>
                                )}
                              </form>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}