import React from 'react';
import {
  Exercise,
  MUSCLE_GROUPS,
  MuscleGroupKey,
} from '../data/sakuraData';
import { filterLibraryExercises } from '../utils/workoutLogic';
import { MaterialIcon } from './SakuraMedia';

interface ExerciseLibraryScreenProps {
  exercises: Exercise[];
  activeFilter: MuscleGroupKey;
  favoriteIds: string[];
  onChangeFilter: (filter: MuscleGroupKey) => void;
  onSelectExercise: (exerciseId: string) => void;
}

const FILTER_TABS: Array<{ key: MuscleGroupKey; label: string }> = [
  { key: 'all', label: 'Tất cả' },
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
}: ExerciseLibraryScreenProps) {
  const filteredExercises = filterLibraryExercises(exercises, activeFilter);

  return (
    <div className="flex flex-col gap-section">
      {/* Page Heading & Filter Chips */}
      <section className="flex flex-col gap-gutter-md" aria-label="Tiêu đề và bộ lọc nhóm cơ">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Thư viện bài tập
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
            Chọn nhóm cơ bạn muốn làm quen hôm nay cùng mèo Mochi.
          </p>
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
          {MUSCLE_GROUPS.map((group) => {
            const isSelected = activeFilter === group.key;
            return (
              <button
                key={group.key}
                type="button"
                onClick={() => onChangeFilter(isSelected ? 'all' : group.key)}
                aria-pressed={isSelected}
                className={`h-full text-left rounded-xl border p-gutter-lg flex flex-col justify-between gap-gutter-md transition-colors duration-state-change ${
                  isSelected
                    ? 'bg-sakura-mist dark:bg-dark-surface-container-high border-light-primary dark:border-dark-primary'
                    : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center w-10 h-10 rounded-full ${
                    group.isTertiary
                      ? 'bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary'
                      : 'bg-sakura-mist dark:bg-dark-surface-container text-light-primary dark:text-dark-primary'
                  }`}
                >
                  <MaterialIcon name={group.icon} />
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <h3 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {group.label}
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {group.subtitle}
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
                      {isFav && (
                        <MaterialIcon
                          name="favorite"
                          filled
                          className="text-body-md text-light-primary dark:text-dark-primary shrink-0"
                        />
                      )}
                    </div>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums truncate">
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
      </section>
    </div>
  );
}
