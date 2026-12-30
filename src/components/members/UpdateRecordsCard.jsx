import { useState, useEffect, useCallback } from 'react';
import {
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Coins,
  Pencil,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import EduLmsModal from '../edulms/EduLmsModal';

const SERVICE_TYPES = [
  { value: 'tuesday_evening', label: 'Tuesday — 3rd Day Worship (Evening)' },
  { value: 'sabbath_morning', label: 'Saturday — Sabbath Day Worship (Morning)' },
  { value: 'sabbath_afternoon', label: 'Saturday — Sabbath Day Worship (Afternoon)' },
  { value: 'sabbath_evening', label: 'Saturday — Sabbath Day Worship (Evening)' },
];

const ATTENDANCE_CODES = [
  { value: 1, label: '1 — On-time (Sakto sa oras)' },
  { value: 3, label: '3 — Another Branch (Ibang branch)' },
  { value: 127, label: '127 — Late (Nahuli sa pagdalo)' },
  { value: 216, label: '216 — Self-Worship (Sa bahay)' },
];

const TITLE_OPTIONS = [
  'NMSchool',
  'Member 1',
  'Member 2',
  'Evangelist 1',
  'Evangelist 2',
  'Deacon/Deaconess',
  'Missionary',
  'Elder',
  'None',
];

const TITLE_ORDER = [
  'Elder',
  'Missionary',
  'Deacon/Deaconess',
  'Evangelist 2',
  'Evangelist 1',
  'Member 2',
  'Member 1',
  'NMSchool',
  'None',
];

const UNIT_OPTIONS = [1, 2, 3, 4, 5];

function getUnitRank(unitNumber) {
  const parsed = Number(unitNumber);
  if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 5) return parsed;
  if (Number.isFinite(parsed) && parsed > 0) return parsed;
  return 999;
}

function getTitleRank(title) {
  const idx = TITLE_ORDER.indexOf(String(title || '').trim());
  return idx === -1 ? TITLE_ORDER.length : idx;
}

function sortMembersByUnitAndTitle(list = []) {
  return [...list].sort((a, b) => {
    const unitDiff = getUnitRank(a.unit_number) - getUnitRank(b.unit_number);
    if (unitDiff !== 0) return unitDiff;

    const titleDiff = getTitleRank(a.title) - getTitleRank(b.title);
    if (titleDiff !== 0) return titleDiff;

    return String(a.full_name || '').localeCompare(String(b.full_name || ''));
  });
}

function getTodayISO() {
  return new Date().toISOString().split('T')[0];
}

function getWeekFromDateISO(dateISO) {
  const day = Number(String(dateISO || '').split('-')[2] || 1);
  return Math.min(5, Math.max(1, Math.ceil(day / 7)));
}

function formatWeekLabel(week) {
  if (week === 1) return '1st Week';
  if (week === 2) return '2nd Week';
  if (week === 3) return '3rd Week';
  if (week === 4) return '4th Week';
  return '5th Week';
}

export default function UpdateRecordsCard({ groups = [], currentUserId, onRecordSaved }) {
  const [selectedGroupId, setSelectedGroupId] = useState(groups?.[0]?.id || '');
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [actionNotice, setActionNotice] = useState('');

  // Attendance Modal State
  const [attendanceMember, setAttendanceMember] = useState(null);
  const [serviceDate, setServiceDate] = useState(getTodayISO());
  const [serviceType, setServiceType] = useState('sabbath_morning');
  const [attendanceCode, setAttendanceCode] = useState(1);
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [modalError, setModalError] = useState('');

  // Tithes Modal State
  const [titheMember, setTitheMember] = useState(null);
  const [titheDate, setTitheDate] = useState(getTodayISO());
  const [titheWeek, setTitheWeek] = useState(getWeekFromDateISO(getTodayISO()));
  const [titheParticipated, setTitheParticipated] = useState(true);
  const [savingTithe, setSavingTithe] = useState(false);
  const [titheError, setTitheError] = useState('');

  // EduLMS Modal State
  const [eduLmsMember, setEduLmsMember] = useState(null);

  // Edit Member Modal State (Title/EduLMS Level + Unit 1-5)
  const [editingMember, setEditingMember] = useState(null);
  const [editTitle, setEditTitle] = useState('NMSchool');
  const [editUnitNumber, setEditUnitNumber] = useState('1');
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState('');

  // Delete Member Modal State
  const [deletingMember, setDeletingMember] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const activeGroupId = selectedGroupId || groups?.[0]?.id || '';
  const activeGroupName = groups.find((g) => g.id === activeGroupId)?.name || '';

  const fetchMembersByGroup = useCallback(async (groupId) => {
    if (!groupId) return;
    setLoading(true);
    setError('');
    try {
      const { data, error: fetchError } = await supabase
        .from('members')
        .select('id, full_name, title, unit_number, membership_status')
        .eq('group_id', groupId)
        .order('full_name', { ascending: true });

      if (fetchError) throw fetchError;
      setMembers(sortMembersByUnitAndTitle(data || []));
    } catch (err) {
      setError(err?.message || 'Failed to load members.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeGroupId) {
      fetchMembersByGroup(activeGroupId);
    }
  }, [activeGroupId, fetchMembersByGroup]);

  const openAttendanceModal = (member) => {
    setAttendanceMember(member);
    setModalError('');
    setActionNotice('');
  };

  const closeAttendanceModal = () => {
    setAttendanceMember(null);
    setModalError('');
  };

  const handleSaveAttendance = async (e) => {
    e.preventDefault();
    if (!attendanceMember) return;

    setSavingAttendance(true);
    setModalError('');

    try {
      const { error: upsertError } = await supabase.from('attendance_records').upsert(
        {
          member_id: attendanceMember.id,
          service_date: serviceDate,
          service_type: serviceType,
          attendance_code: Number(attendanceCode),
          recorded_by: currentUserId || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'member_id,service_date,service_type' }
      );

      if (upsertError) throw upsertError;

      const serviceLabel =
        SERVICE_TYPES.find((s) => s.value === serviceType)?.label || serviceType;

      setActionNotice(
        `Saved attendance for ${attendanceMember.full_name} — ${serviceDate} (${serviceLabel}, Code ${attendanceCode}).`
      );
      closeAttendanceModal();
      onRecordSaved?.();
    } catch (err) {
      setModalError(err?.message || 'Failed to save attendance record.');
    } finally {
      setSavingAttendance(false);
    }
  };

  const openTitheModal = async (member) => {
    const initialDate = getTodayISO();
    const initialWeek = getWeekFromDateISO(initialDate);

    setTitheMember(member);
    setTitheDate(initialDate);
    setTitheWeek(initialWeek);
    setTitheParticipated(true);
    setTitheError('');
    setActionNotice('');

    const { data } = await supabase
      .from('tithe_records')
      .select('participated, week_number')
      .eq('member_id', member.id)
      .eq('tithe_date', initialDate)
      .maybeSingle();

    if (data) {
      setTitheParticipated(Boolean(data.participated));
      if (data.week_number) setTitheWeek(Number(data.week_number));
    }
  };

  const closeTitheModal = () => {
    setTitheMember(null);
    setTitheError('');
  };

  const handleTitheDateChange = async (nextDate) => {
    setTitheDate(nextDate);
    const computedWeek = getWeekFromDateISO(nextDate);
    setTitheWeek(computedWeek);

    if (!titheMember || !nextDate) return;
    const { data } = await supabase
      .from('tithe_records')
      .select('participated, week_number')
      .eq('member_id', titheMember.id)
      .eq('tithe_date', nextDate)
      .maybeSingle();

    if (data) {
      setTitheParticipated(Boolean(data.participated));
      if (data.week_number) setTitheWeek(Number(data.week_number));
    } else {
      setTitheParticipated(true);
    }
  };

  const handleSaveTithe = async (e) => {
    e.preventDefault();
    if (!titheMember) return;

    setSavingTithe(true);
    setTitheError('');

    try {
      const { error: upsertError } = await supabase.from('tithe_records').upsert(
        {
          member_id: titheMember.id,
          tithe_date: titheDate,
          week_number: Number(titheWeek),
          participated: Boolean(titheParticipated),
          recorded_by: currentUserId || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'member_id,tithe_date' }
      );

      if (upsertError) throw upsertError;

      setActionNotice(
        `${titheParticipated ? 'Recorded' : 'Cleared'} tithe for ${titheMember.full_name} — ${titheDate} (${formatWeekLabel(Number(titheWeek))}).`
      );
      closeTitheModal();
      onRecordSaved?.();
    } catch (err) {
      setTitheError(err?.message || 'Failed to save tithe record.');
    } finally {
      setSavingTithe(false);
    }
  };

  const openEduLmsModal = (member) => {
    setActionNotice('');
    setEduLmsMember({
      ...member,
      group_name: member.group_name || activeGroupName || '—',
    });
  };

  const closeEduLmsModal = () => {
    setEduLmsMember(null);
  };

  const openEditModal = (member) => {
    setEditingMember(member);
    setEditTitle(member.title || 'NMSchool');
    setEditUnitNumber(String(member.unit_number ?? 1));
    setEditError('');
    setActionNotice('');
  };

  const closeEditModal = () => {
    setEditingMember(null);
    setEditError('');
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingMember) return;

    setSavingEdit(true);
    setEditError('');

    try {
      const nextUnit = Number(editUnitNumber);
      const { error: updateError } = await supabase
        .from('members')
        .update({
          title: editTitle,
          unit_number: nextUnit,
        })
        .eq('id', editingMember.id);

      if (updateError) throw updateError;

      setActionNotice(
        `Updated ${editingMember.full_name} — Title/EduLMS Level: ${editTitle}, Unit ${nextUnit}.`
      );
      closeEditModal();
      await fetchMembersByGroup(activeGroupId);
      onRecordSaved?.();
    } catch (err) {
      setEditError(err?.message || 'Failed to update member.');
    } finally {
      setSavingEdit(false);
    }
  };

  const openDeleteModal = (member) => {
    setDeletingMember(member);
    setDeleteError('');
    setActionNotice('');
  };

  const closeDeleteModal = () => {
    setDeletingMember(null);
    setDeleteError('');
  };

  const handleConfirmDelete = async () => {
    if (!deletingMember) return;

    setDeleting(true);
    setDeleteError('');

    try {
      const { error: deleteErrorRes } = await supabase
        .from('members')
        .delete()
        .eq('id', deletingMember.id);

      if (deleteErrorRes) throw deleteErrorRes;

      setActionNotice(`Removed ${deletingMember.full_name} from member records.`);
      closeDeleteModal();
      await fetchMembersByGroup(activeGroupId);
      onRecordSaved?.();
    } catch (err) {
      setDeleteError(err?.message || 'Failed to delete member.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] p-6 shadow-sm">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--wt-border)] pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--wt-primary)]/10 text-[var(--wt-primary)]">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[var(--wt-navy)] dark:text-white">
              Update Records
            </h2>
            <p className="text-xs text-[var(--wt-muted)]">
              Select a group to update member Attendance, Tithes, or EduLMS progress
            </p>
          </div>
        </div>
        <span className="rounded-full bg-[var(--wt-primary)]/10 px-3 py-1 text-xs font-semibold text-[var(--wt-primary)]">
          {members.length} members in {activeGroupName || 'group'}
        </span>
      </div>

      {/* 1. Group Selector Pills */}
      <div className="mb-5 flex flex-wrap gap-2">
        {groups.map((g) => {
          const isSelected = g.id === activeGroupId;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                setSelectedGroupId(g.id);
                setActionNotice('');
              }}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                isSelected
                  ? 'bg-[var(--wt-primary)] text-white shadow-sm'
                  : 'border border-[var(--wt-border)] bg-[var(--wt-bg)] text-[var(--wt-text)] hover:border-[var(--wt-primary)]'
              }`}
            >
              {g.name}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-[#E5484D]/30 bg-[#E5484D]/10 px-4 py-2.5 text-xs font-medium text-[#E5484D]">
          {error}
        </div>
      )}

      {actionNotice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#20A878]/30 bg-[#20A878]/10 px-4 py-2.5 text-xs font-medium text-[#20A878]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{actionNotice}</span>
        </div>
      )}

      {/* 2. Members Rows with Action Buttons + Edit/Delete */}
      <div className="space-y-2.5">
        {loading && (
          <p className="py-6 text-center text-sm text-[var(--wt-muted)]">Loading members...</p>
        )}

        {!loading && members.length === 0 && (
          <div className="rounded-xl border border-dashed border-[var(--wt-border)] bg-[var(--wt-bg)] py-8 text-center">
            <p className="text-sm font-medium text-[var(--wt-muted)]">
              No members registered in {activeGroupName || 'this group'} yet.
            </p>
            <p className="mt-1 text-xs text-[var(--wt-muted)]">
              Use the <strong>Add Member</strong> tab to register members.
            </p>
          </div>
        )}

        {!loading &&
          members.map((m) => (
            <div
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-[var(--wt-navy)] dark:text-white">
                  {m.full_name}
                </p>
                <p className="text-xs text-[var(--wt-muted)]">
                  {m.title || 'NMSchool'} · Unit {m.unit_number ?? '—'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAttendanceModal(m)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1266D5] px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                >
                  <CalendarCheck className="h-3.5 w-3.5" />
                  Attendance
                </button>
                <button
                  type="button"
                  onClick={() => openTitheModal(m)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#20A878] px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                >
                  <Coins className="h-3.5 w-3.5" />
                  Tithes
                </button>
                <button
                  type="button"
                  onClick={() => openEduLmsModal(m)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5A623] px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  EduLMS
                </button>

                {/* Adjacent Edit & Delete Icons */}
                <div className="ml-1 flex items-center gap-1 border-l border-[var(--wt-border)] pl-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(m)}
                    title="Edit Title / EduLMS Level & Unit"
                    aria-label={`Edit ${m.full_name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--wt-border)] bg-[var(--wt-card)] text-[var(--wt-text)] transition hover:border-[var(--wt-primary)] hover:text-[var(--wt-primary)]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openDeleteModal(m)}
                    title="Remove inactive member"
                    aria-label={`Delete ${m.full_name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5484D]/30 bg-[#E5484D]/10 text-[#E5484D] transition hover:bg-[#E5484D] hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
      </div>

      {/* Attendance Recording Modal */}
      {attendanceMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-2 border-b border-[var(--wt-border)] pb-3">
              <div>
                <h3 className="text-base font-bold text-[var(--wt-navy)] dark:text-white">
                  Record Attendance
                </h3>
                <p className="text-xs text-[var(--wt-muted)]">
                  {attendanceMember.full_name} · {attendanceMember.title || 'NMSchool'} (Unit{' '}
                  {attendanceMember.unit_number ?? '—'})
                </p>
              </div>
              <button
                type="button"
                onClick={closeAttendanceModal}
                className="rounded-lg p-1 text-[var(--wt-muted)] hover:bg-[var(--wt-bg)] hover:text-[var(--wt-text)]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalError && (
              <div className="mb-3 rounded-xl border border-[#E5484D]/30 bg-[#E5484D]/10 px-3 py-2 text-xs font-medium text-[#E5484D]">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveAttendance} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--wt-text)]">
                  Worship Date
                </label>
                <input
                  type="date"
                  value={serviceDate}
                  onChange={(e) => setServiceDate(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3.5 py-2.5 text-sm text-[var(--wt-text)] outline-none focus:border-[var(--wt-primary)]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--wt-text)]">
                  Service Type
                </label>
                <select
                  value={serviceType}
                  onChange={(e) => setServiceType(e.target.value)}
                  className="w-full rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3.5 py-2.5 text-sm text-[var(--wt-text)] outline-none focus:border-[var(--wt-primary)]"
                >
                  {SERVICE_TYPES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--wt-text)]">
                  Code Attend
                </label>
                <select
                  value={attendanceCode}
                  onChange={(e) => setAttendanceCode(Number(e.target.value))}
                  className="w-full rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3.5 py-2.5 text-sm text-[var(--wt-text)] outline-none focus:border-[var(--wt-primary)]"
                >
                  {ATTENDANCE_CODES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeAttendanceModal}
                  className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-4 py-2 text-xs font-semibold text-[var(--wt-text)] hover:border-[var(--wt-primary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAttendance}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1266D5] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                >
                  <CalendarCheck className="h-3.5 w-3.5" />
                  {savingAttendance ? 'Saving...' : 'Save Attendance'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Tithes Recording Modal */}
      {titheMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-2 border-b border-[var(--wt-border)] pb-3">
              <div>
                <h3 className="text-base font-bold text-[var(--wt-navy)] dark:text-white">
                  Record Tithes 🌾
                </h3>
                <p className="text-xs text-[var(--wt-muted)]">
                  {titheMember.full_name} · {titheMember.title || 'NMSchool'} (Unit{' '}
                  {titheMember.unit_number ?? '—'})
                </p>
              </div>
              <button
                type="button"
                onClick={closeTitheModal}
                className="rounded-lg p-1 text-[var(--wt-muted)] hover:bg-[var(--wt-bg)] hover:text-[var(--wt-text)]"
                aria-label="Close tithes modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {titheError && (
              <div className="mb-3 rounded-xl border border-[#E5484D]/30 bg-[#E5484D]/10 px-3 py-2 text-xs font-medium text-[#E5484D]">
                {titheError}
              </div>
            )}

            <form onSubmit={handleSaveTithe} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--wt-text)]">
                  Tithe Date
                </label>
                <input
                  type="date"
                  value={titheDate}
                  onChange={(e) => handleTitheDateChange(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3.5 py-2.5 text-sm text-[var(--wt-text)] outline-none focus:border-[#20A878]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--wt-text)]">
                  Week of Month
                </label>
                <select
                  value={titheWeek}
                  onChange={(e) => setTitheWeek(Number(e.target.value))}
                  className="w-full rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3.5 py-2.5 text-sm text-[var(--wt-text)] outline-none focus:border-[#20A878]"
                >
                  {[1, 2, 3, 4, 5].map((wk) => (
                    <option key={wk} value={wk}>
                      {formatWeekLabel(wk)}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3.5 py-2.5">
                <span className="text-xs font-semibold text-[var(--wt-text)]">
                  Tithe Participation (🌾)
                </span>
                <input
                  type="checkbox"
                  checked={titheParticipated}
                  onChange={(e) => setTitheParticipated(e.target.checked)}
                  className="h-4 w-4 accent-[#20A878]"
                />
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeTitheModal}
                  className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-4 py-2 text-xs font-semibold text-[var(--wt-text)] hover:border-[var(--wt-primary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTithe}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#20A878] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                >
                  <Coins className="h-3.5 w-3.5" />
                  {savingTithe ? 'Saving...' : 'Save Tithe'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EduLMS Modal */}
      {eduLmsMember && (
        <EduLmsModal
          member={eduLmsMember}
          onClose={closeEduLmsModal}
          onSaved={() => {
            setActionNotice(
              `Saved EduLMS progress for ${eduLmsMember.full_name} (${eduLmsMember.title || 'NMSchool'}).`
            );
            onRecordSaved?.();
          }}
        />
      )}

      {/* Edit Member Modal (Title / EduLMS Level + Unit) */}
      {editingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-2 border-b border-[var(--wt-border)] pb-3">
              <div>
                <h3 className="text-base font-bold text-[var(--wt-navy)] dark:text-white">
                  Edit Title / EduLMS Level &amp; Unit
                </h3>
                <p className="text-xs text-[var(--wt-muted)]">{editingMember.full_name}</p>
              </div>
              <button
                type="button"
                onClick={closeEditModal}
                className="rounded-lg p-1 text-[var(--wt-muted)] hover:bg-[var(--wt-bg)] hover:text-[var(--wt-text)]"
                aria-label="Close edit modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {editError && (
              <div className="mb-3 rounded-xl border border-[#E5484D]/30 bg-[#E5484D]/10 px-3 py-2 text-xs font-medium text-[#E5484D]">
                {editError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--wt-text)]">
                  Title / EduLMS Level
                </label>
                <select
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3.5 py-2.5 text-sm text-[var(--wt-text)] outline-none focus:border-[var(--wt-primary)]"
                >
                  {TITLE_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-[var(--wt-text)]">
                  Unit (1–5)
                </label>
                <select
                  value={editUnitNumber}
                  onChange={(e) => setEditUnitNumber(e.target.value)}
                  className="w-full rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-3.5 py-2.5 text-sm text-[var(--wt-text)] outline-none focus:border-[var(--wt-primary)]"
                >
                  {UNIT_OPTIONS.map((u) => (
                    <option key={u} value={u}>
                      Unit {u}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeEditModal}
                  className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-4 py-2 text-xs font-semibold text-[var(--wt-text)] hover:border-[var(--wt-primary)]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--wt-primary)] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Member Confirmation Modal */}
      {deletingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-[var(--wt-border)] bg-[var(--wt-card)] p-6 shadow-xl">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-[#E5484D]">Remove Member</h3>
                <p className="mt-1 text-xs text-[var(--wt-muted)]">
                  Are you sure you want to remove{' '}
                  <strong className="text-[var(--wt-text)]">{deletingMember.full_name}</strong>{' '}
                  from the roster? This is intended for members who have been inactive for a long
                  time and will also remove their linked records.
                </p>
              </div>
              <button
                type="button"
                onClick={closeDeleteModal}
                className="rounded-lg p-1 text-[var(--wt-muted)] hover:bg-[var(--wt-bg)] hover:text-[var(--wt-text)]"
                aria-label="Close delete modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {deleteError && (
              <div className="mb-3 rounded-xl border border-[#E5484D]/30 bg-[#E5484D]/10 px-3 py-2 text-xs font-medium text-[#E5484D]">
                {deleteError}
              </div>
            )}

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeDeleteModal}
                className="rounded-xl border border-[var(--wt-border)] bg-[var(--wt-bg)] px-4 py-2 text-xs font-semibold text-[var(--wt-text)] hover:border-[var(--wt-primary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5484D] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deleting ? 'Removing...' : 'Delete Member'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}