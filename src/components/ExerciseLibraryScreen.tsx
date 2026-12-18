import React, { useMemo, useState } from 'react';
import { MUSCLE_GROUPS } from '../data/sakuraData';
import type { CreateExercisePayload, Exercise, MuscleGroupKey } from '../types/api';
import { CUSTOM_EXERCISE_LIMITS, filterLibraryExercises } from '../utils/workoutLogic';
import { MaterialIcon } from './SakuraMedia';

interface ExerciseLibraryScreenProps {
  exercises: Exercise[];
  activeFilter: MuscleGroupKey;
  favoriteIds: string[];
  onChangeFilter: (filter: MuscleGroupKey) => void;
  onSelectExercise: (exerciseId: string) => void;
  onCreateExercise: (payload: CreateExercisePayload) => Promise<void>;
}

const FILTER_TABS: Array<{ key: MuscleGroupKey; label: string }> = [
  { key: 'all', label: 'Tất cả' },
  { key: 'lower', label: 'Mông & Đùi' },
  { key: 'upper', label: 'Tay & Vai' },
  { key: 'core', label: 'Bụng & Lưng' },
  { key: 'stretch', label: 'Giãn cơ' },
];

type GroupOption = Exclude<MuscleGroupKey, 'all'>;

const GROUP_OPTIONS: Array<{ key: GroupOption; label: string }> = [
  { key: 'lower', label: 'Mông & Đùi' },
  { key: 'upper', label: 'Tay & Vai' },
  { key: 'core', label: 'Bụng & Lưng' },
  { key: 'stretch', label: 'Giãn cơ' },
];

export function ExerciseLibraryScreen({
  exercises,
  activeFilter,
  favoriteIds,
  onChangeFilter,
  onSelectExercise,
  onCreateExercise,
}: ExerciseLibraryScreenProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [name, setName] = useState('');
  const [group, setGroup] = useState<GroupOption>('lower');
  const [sets, setSets] = useState<number>(3);
  const [repsLabel, setRepsLabel] = useState('12 lần');
  const [restSeconds, setRestSeconds] = useState<number>(45);
  const [description, setDescription] = useState('');
  const [mochiTip, setMochiTip] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const filteredExercises = useMemo(() => {
    const byGroup = filterLibraryExercises(exercises, activeFilter);
    const query = searchQuery.trim().toLowerCase();
    return byGroup.filter((ex) => {
      if (favoritesOnly && !favoriteIds.includes(ex.id)) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        ex.name.toLowerCase().includes(query) ||
        ex.description.toLowerCase().includes(query) ||
        ex.groupLabel.toLowerCase().includes(query)
      );
    });
  }, [exercises, activeFilter, searchQuery, favoritesOnly, favoriteIds]);

  function resetCreateForm() {
    setName('');
    setGroup(activeFilter === 'all' ? 'lower' : activeFilter);
    setSets(3);
    setRepsLabel('12 lần');
    setRestSeconds(45);
    setDescription('');
    setMochiTip('');
    setFormError(null);
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isCreating) return;

    const trimmedName = name.trim();
    const trimmedReps = repsLabel.trim();
    const trimmedDesc = description.trim();
    const trimmedTip = mochiTip.trim();

    if (
      trimmedName.length < CUSTOM_EXERCISE_LIMITS.minNameLength ||
      trimmedName.length > CUSTOM_EXERCISE_LIMITS.maxNameLength
    ) {
      setFormError(
        `Tên bài tập cần từ ${CUSTOM_EXERCISE_LIMITS.minNameLength} đến ${CUSTOM_EXERCISE_LIMITS.maxNameLength} ký tự.`
      );
      return;
    }
    if (
      !Number.isInteger(sets) ||
      sets < CUSTOM_EXERCISE_LIMITS.minSets ||
      sets > CUSTOM_EXERCISE_LIMITS.maxSets
    ) {
      setFormError(
        `Số hiệp phải từ ${CUSTOM_EXERCISE_LIMITS.minSets} đến ${CUSTOM_EXERCISE_LIMITS.maxSets}.`
      );
      return;
    }
    if (
      trimmedReps.length < CUSTOM_EXERCISE_LIMITS.minRepsLength ||
      trimmedReps.length > CUSTOM_EXERCISE_LIMITS.maxRepsLength
    ) {
      setFormError(
        `Số lần / thời lượng mỗi hiệp cần từ ${CUSTOM_EXERCISE_LIMITS.minRepsLength} đến ${CUSTOM_EXERCISE_LIMITS.maxRepsLength} ký tự.`
      );
      return;
    }
    if (
      !Number.isInteger(restSeconds) ||
      restSeconds < CUSTOM_EXERCISE_LIMITS.minRestSeconds ||
      restSeconds > CUSTOM_EXERCISE_LIMITS.maxRestSeconds
    ) {
      setFormError(
        `Thời gian nghỉ phải từ ${CUSTOM_EXERCISE_LIMITS.minRestSeconds} đến ${CUSTOM_EXERCISE_LIMITS.maxRestSeconds} giây.`
      );
      return;
    }
    if (
      trimmedDesc.length < CUSTOM_EXERCISE_LIMITS.minDescriptionLength ||
      trimmedDesc.length > CUSTOM_EXERCISE_LIMITS.maxDescriptionLength
    ) {
      setFormError(
        `Mô tả bài tập cần từ ${CUSTOM_EXERCISE_LIMITS.minDescriptionLength} đến ${CUSTOM_EXERCISE_LIMITS.maxDescriptionLength} ký tự.`
      );
      return;
    }
    if (trimmedTip.length > CUSTOM_EXERCISE_LIMITS.maxMochiTipLength) {
      setFormError(`Lời khuyên Mochi tối đa ${CUSTOM_EXERCISE_LIMITS.maxMochiTipLength} ký tự.`);
      return;
    }

    setFormError(null);
    setIsCreating(true);
    try {
      await onCreateExercise({
        name: trimmedName,
        group,
        sets,
        repsLabel: trimmedReps,
        restSeconds,
        description: trimmedDesc,
        mochiTip: trimmedTip || undefined,
      });
      resetCreateForm();
      setShowCreateForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Không thể tạo bài tập mới lúc này.');
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <div className="flex flex-col gap-section">
      {/* Page Heading, Create Button & Filter Chips */}
      <section className="flex flex-col gap-gutter-md" aria-label="Tiêu đề và bộ lọc nhóm cơ">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
              Thư viện bài tập
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
              Chọn nhóm cơ bạn muốn làm quen hôm nay cùng mèo Mochi.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (!showCreateForm) {
                resetCreateForm();
              }
              setShowCreateForm((prev) => !prev);
            }}
            className="min-h-[44px] shrink-0 inline-flex items-center justify-center gap-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-gutter-lg py-gutter-sm font-label text-label-md transition-colors duration-state-change hover:bg-light-primary-container dark:hover:bg-dark-primary-container active:scale-95 whitespace-nowrap"
          >
            <MaterialIcon name={showCreateForm ? 'close' : 'add'} className="text-body-lg" />
            <span>{showCreateForm ? 'Đóng biểu mẫu' : 'Tạo bài tập mới'}</span>
          </button>
        </div>

        {/* Inline Custom Exercise Form */}
        {showCreateForm && (
          <form
            onSubmit={(e) => void handleCreateSubmit(e)}
            className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-md"
            aria-label="Tạo bài tập mới"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Thêm bài tập tự tạo
              </h2>
              <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                Lưu vào thư viện cá nhân
              </span>
            </div>

            {formError && (
              <p
                role="alert"
                className="rounded-lg bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container px-gutter-md py-gutter-sm font-body text-body-md"
              >
                {formError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="custom-ex-name" className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Tên bài tập *
                </label>
                <input
                  id="custom-ex-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Đá chân sau nhẹ"
                  maxLength={CUSTOM_EXERCISE_LIMITS.maxNameLength}
                  disabled={isCreating}
                  className="min-h-[42px] rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="custom-ex-group" className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Nhóm cơ *
                </label>
                <select
                  id="custom-ex-group"
                  value={group}
                  onChange={(e) => setGroup(e.target.value as GroupOption)}
                  disabled={isCreating}
                  className="min-h-[42px] rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
                >
                  {GROUP_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="custom-ex-sets" className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Số hiệp *
                </label>
                <input
                  id="custom-ex-sets"
                  type="number"
                  min={CUSTOM_EXERCISE_LIMITS.minSets}
                  max={CUSTOM_EXERCISE_LIMITS.maxSets}
                  value={sets}
                  onChange={(e) => setSets(Number(e.target.value))}
                  disabled={isCreating}
                  className="min-h-[42px] rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface tabular-nums focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="custom-ex-reps" className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Số lần / nhịp *
                </label>
                <input
                  id="custom-ex-reps"
                  type="text"
                  value={repsLabel}
                  onChange={(e) => setRepsLabel(e.target.value)}
                  placeholder="12 lần"
                  maxLength={CUSTOM_EXERCISE_LIMITS.maxRepsLength}
                  disabled={isCreating}
                  className="min-h-[42px] rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label htmlFor="custom-ex-rest" className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                  Nghỉ (giây) *
                </label>
                <input
                  id="custom-ex-rest"
                  type="number"
                  min={CUSTOM_EXERCISE_LIMITS.minRestSeconds}
                  max={CUSTOM_EXERCISE_LIMITS.maxRestSeconds}
                  value={restSeconds}
                  onChange={(e) => setRestSeconds(Number(e.target.value))}
                  disabled={isCreating}
                  className="min-h-[42px] rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface tabular-nums focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="custom-ex-desc" className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Mô tả động tác *
              </label>
              <textarea
                id="custom-ex-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Mô tả ngắn cách thực hiện và cảm nhận cơ..."
                maxLength={CUSTOM_EXERCISE_LIMITS.maxDescriptionLength}
                disabled={isCreating}
                className="rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="custom-ex-tip" className="font-label text-label-md text-light-on-surface dark:text-dark-on-surface">
                Mẹo nhỏ từ Mochi (tùy chọn)
              </label>
              <input
                id="custom-ex-tip"
                type="text"
                value={mochiTip}
                onChange={(e) => setMochiTip(e.target.value)}
                placeholder="Ghi chú giữ nhịp thở đều hoặc lưu ý khớp..."
                maxLength={CUSTOM_EXERCISE_LIMITS.maxMochiTipLength}
                disabled={isCreating}
                className="min-h-[42px] rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-gutter-sm pt-1">
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                disabled={isCreating}
                className="min-h-[40px] rounded-full border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-xs font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={isCreating}
                className="min-h-[40px] inline-flex items-center gap-gutter-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-gutter-lg py-gutter-xs font-label text-label-md hover:bg-light-primary-container dark:hover:bg-dark-primary-container disabled:opacity-60"
              >
                <MaterialIcon name="save" className="text-body-md" />
                <span>{isCreating ? 'Đang lưu...' : 'Lưu bài tập'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Search Input & Favorites Toggle */}
        <div className="flex flex-col sm:flex-row gap-gutter-sm items-stretch sm:items-center">
          <div className="relative w-full sm:flex-1 min-w-0">
            <MaterialIcon
              name="search"
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant dark:text-dark-on-surface-variant text-body-lg pointer-events-none"
            />
            <label htmlFor="library-search" className="sr-only">
              Tìm kiếm bài tập
            </label>
            <input
              id="library-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm bài tập theo tên hoặc mô tả..."
              className="w-full min-h-[44px] rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant pl-10 pr-4 py-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:border-light-primary dark:focus:border-dark-primary focus:outline-none"
            />
          </div>

          <button
            type="button"
            aria-pressed={favoritesOnly}
            onClick={() => setFavoritesOnly((prev) => !prev)}
            className={`min-h-[44px] shrink-0 inline-flex items-center justify-center gap-gutter-xs rounded-full border px-gutter-md py-gutter-xs font-label text-label-md whitespace-nowrap transition-colors duration-state-change ${
              favoritesOnly
                ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary dark:border-dark-primary'
                : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
            }`}
          >
            <MaterialIcon name="favorite" filled={favoritesOnly} className="text-body-md" />
            <span>Yêu thích</span>
          </button>
        </div>

        {/* Muscle Group Filter Buttons */}
        <div className="flex flex-wrap items-center gap-gutter-sm" role="group" aria-label="Lọc theo nhóm cơ">
          {FILTER_TABS.map((tab) => {
            const active = activeFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeFilter(tab.key)}
                className={`min-h-[40px] shrink-0 inline-flex items-center gap-gutter-xs rounded-full border px-gutter-md py-gutter-xs font-label text-label-md whitespace-nowrap transition-colors duration-state-change ${
                  active
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary dark:border-dark-primary'
                    : 'bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Muscle Groups Grid */}
      <section className="flex flex-col gap-gutter-md" aria-label="Nhóm cơ chính">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Nhóm cơ chính
          </h2>
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {MUSCLE_GROUPS.length} nhóm cơ
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md items-stretch">
          {MUSCLE_GROUPS.map((groupMeta) => {
            const isSelected = activeFilter === groupMeta.key;
            const groupCount = exercises.filter(
              (e) => e.inLibrary && e.group === groupMeta.key
            ).length;
            return (
              <button
                key={groupMeta.key}
                type="button"
                onClick={() => onChangeFilter(isSelected ? 'all' : groupMeta.key)}
                aria-pressed={isSelected}
                className={`w-full text-left rounded-xl border p-gutter-lg flex flex-col justify-between gap-gutter-md transition-colors duration-state-change ${
                  isSelected
                    ? 'bg-sakura-mist dark:bg-dark-surface-container-high border-light-primary dark:border-dark-primary'
                    : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center w-10 h-10 rounded-full ${
                    groupMeta.isTertiary
                      ? 'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary'
                      : 'bg-sakura-mist dark:bg-dark-surface-container text-light-primary dark:text-dark-primary'
                  }`}
                >
                  <MaterialIcon name={groupMeta.icon} />
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {groupMeta.label}
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {groupCount} bài tập
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Exercise List by Muscle Group */}
      <section className="flex flex-col gap-gutter-md" aria-label="Danh sách bài tập">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Bài tập gợi ý
          </h2>
          <span
            data-testid="library-count"
            className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums"
          >
            {filteredExercises.length} bài tập
          </span>
        </div>

        {filteredExercises.length === 0 ? (
          <div className="rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col items-center justify-center text-center gap-gutter-sm">
            <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary">
              <MaterialIcon name="search_off" />
            </span>
            <p className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
              Không tìm thấy bài tập phù hợp
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Thử đổi từ khóa tìm kiếm, tắt bộ lọc yêu thích hoặc tự tạo bài tập mới nhé!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-sm lg:gap-gutter-md">
            {filteredExercises.map((exercise) => {
              const isStretch = exercise.group === 'stretch';
              const isFav = favoriteIds.includes(exercise.id);
              return (
                <button
                  key={exercise.id}
                  type="button"
                  onClick={() => onSelectExercise(exercise.id)}
                  className="w-full text-left rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex items-center justify-between gap-gutter-md transition-colors duration-state-change hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                >
                  <div className="flex items-center gap-gutter-md min-w-0">
                    <span
                      className={`inline-flex items-center justify-center w-10 h-10 rounded-md shrink-0 ${
                        isStretch
                          ? 'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary'
                          : 'bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary'
                      }`}
                    >
                      <MaterialIcon name={exercise.icon} />
                    </span>
                    <div className="flex flex-col gap-gutter-xs min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                          {exercise.name}
                        </h3>
                        {exercise.isCustom && (
                          <span className="shrink-0 rounded-full bg-sakura-blush dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface px-2 py-0.5 font-label text-label-sm">
                            Tự tạo
                          </span>
                        )}
                        {isFav && (
                          <MaterialIcon
                            name="favorite"
                            filled
                            className="text-body-md text-light-primary dark:text-dark-primary shrink-0"
                          />
                        )}
                      </div>
                      <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums text-pretty">
                        {exercise.summaryLine}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-full bg-light-surface-container dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary">
                    <MaterialIcon name="chevron_right" className="text-body-lg" />
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
