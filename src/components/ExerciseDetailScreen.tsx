import React, { useEffect, useState } from 'react';
import type { Exercise } from '../types/api';
import { MaterialIcon, ResilientImage } from './SakuraMedia';
import { ExerciseMotionDemo } from './ExerciseMotionDemo';
import { MuscleFocusMap } from './MuscleFocusMap';

interface ExerciseDetailScreenProps {
  exercise: Exercise;
  isFavorite: boolean;
  onBack: () => void;
  onToggleFavorite: (exerciseId: string) => void;
  onStartExercise: (exerciseId: string) => void;
  onDeleteExercise?: (exerciseId: string) => Promise<void>;
}

export function ExerciseDetailScreen({
  exercise,
  isFavorite,
  onBack,
  onToggleFavorite,
  onStartExercise,
  onDeleteExercise,
}: ExerciseDetailScreenProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [visualMode, setVisualMode] = useState<'motion' | 'image'>('motion');

  useEffect(() => {
    setVisualMode('motion');
    setConfirmDelete(false);
    setDeleteError(null);
  }, [exercise.id]);

  async function handleConfirmDelete() {
    if (!onDeleteExercise || isDeleting) return;
    setDeleteError(null);
    setIsDeleting(true);
    try {
      await onDeleteExercise(exercise.id);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Không thể xóa bài tập lúc này.');
      setIsDeleting(false);
    }
  }

  return (
    <div className="min-h-screen w-full bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex flex-col">
      {/* Contextual Detail Header */}
      <header className="sticky top-0 z-20 bg-light-surface/95 dark:bg-dark-surface/95 backdrop-blur-sm border-b border-light-outline-variant dark:border-dark-outline-variant">
        <div className="w-full max-w-md lg:max-w-4xl mx-auto px-page-margin lg:px-8 py-gutter-md flex items-center justify-between gap-gutter-sm">
          <button
            type="button"
            onClick={onBack}
            aria-label="Quay lại"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-state-change hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
          >
            <MaterialIcon name="arrow_back" />
          </button>

          <span className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface truncate">
            Chi tiết bài tập
          </span>

          <button
            type="button"
            onClick={() => onToggleFavorite(exercise.id)}
            aria-label={isFavorite ? 'Bỏ lưu bài tập yêu thích' : 'Lưu bài tập yêu thích'}
            aria-pressed={isFavorite}
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant transition-colors duration-state-change hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container active:scale-95"
          >
            <MaterialIcon name="favorite" filled={isFavorite} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="grow w-full max-w-md lg:max-w-4xl mx-auto px-page-margin lg:px-8 pt-gutter-lg pb-12 flex flex-col gap-section">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-section items-start">
          {/* Visual Demo, Attributes & Muscle Diagram */}
          <div className="lg:col-span-6 flex flex-col gap-section">
            <section className="flex flex-col gap-gutter-md" aria-label="Minh họa và thông số bài tập">
              {/* Toggle: Minh họa động vs Ảnh Mochi */}
              <div className="flex flex-col gap-gutter-sm">
                <div
                  className="grid grid-cols-2 gap-1 p-1 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
                  role="tablist"
                  aria-label="Chế độ xem minh họa bài tập"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={visualMode === 'motion'}
                    onClick={() => setVisualMode('motion')}
                    className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-full px-gutter-md py-1.5 font-label text-label-md transition-colors duration-state-change ${
                      visualMode === 'motion'
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-xs'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    <MaterialIcon name="play_circle" className="text-body-lg" />
                    <span>Minh họa động</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={visualMode === 'image'}
                    onClick={() => setVisualMode('image')}
                    className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-full px-gutter-md py-1.5 font-label text-label-md transition-colors duration-state-change ${
                      visualMode === 'image'
                        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-xs'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    <MaterialIcon name="image" className="text-body-lg" />
                    <span>Ảnh Mochi</span>
                  </button>
                </div>

                {visualMode === 'motion' ? (
                  <ExerciseMotionDemo exercise={exercise} />
                ) : (
                  <div className="w-full rounded-xl overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container">
                    <ResilientImage
                      src={exercise.heroImage}
                      alt={`Mèo Mochi minh họa tư thế ${exercise.name} nhẹ nhàng cho người mới`}
                      className="w-full h-48 lg:h-60 object-cover"
                      fallbackLabel={exercise.name}
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center gap-gutter-xs">
                  <span className="inline-flex items-center rounded-full bg-sakura-blush dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface px-gutter-md py-gutter-xs font-label text-label-md">
                    {exercise.groupLabel}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-light-tertiary dark:bg-dark-tertiary text-light-on-tertiary dark:text-dark-on-tertiary px-gutter-md py-gutter-xs font-label text-label-md">
                    {exercise.level}
                  </span>
                  {exercise.isCustom && (
                    <span className="inline-flex items-center rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-label text-label-md">
                      Tự tạo
                    </span>
                  )}
                </div>

                <h1 className="font-headline text-headline-lg-mobile lg:text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
                  {exercise.name}
                </h1>

                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                  {exercise.description}
                </p>
              </div>

              {/* Key Attributes Row */}
              <div className="grid grid-cols-3 gap-gutter-sm items-stretch">
                <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col items-center justify-center gap-gutter-xs text-center">
                  <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Số hiệp
                  </span>
                  <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {exercise.sets} hiệp
                  </span>
                </div>
                <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col items-center justify-center gap-gutter-xs text-center">
                  <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Số lần
                  </span>
                  <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {exercise.repsLabel}
                  </span>
                </div>
                <div className="rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex flex-col items-center justify-center gap-gutter-xs text-center">
                  <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Thời gian nghỉ
                  </span>
                  <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {exercise.restSeconds} giây
                  </span>
                </div>
              </div>
            </section>

            {/* Target Muscle Groups Diagram */}
            <section className="flex flex-col gap-gutter-md" aria-label="Nhóm cơ tác động">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Nhóm cơ tác động
              </h2>

              <MuscleFocusMap exercise={exercise} showMuscleList={false} compact />

              <article className="w-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex flex-col gap-gutter-sm">
                {exercise.targetMuscles.map((muscle) => (
                  <div key={muscle.name} className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-sm min-w-0">
                      <span
                        className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                          muscle.isPrimary
                            ? 'bg-light-primary dark:bg-dark-primary'
                            : 'bg-sakura-petal'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                          {muscle.name}
                        </span>
                        <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {muscle.role}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 font-label text-label-sm ${
                        muscle.isPrimary
                          ? 'bg-light-primary/12 dark:bg-dark-primary-container/25 text-light-primary dark:text-dark-primary'
                          : 'bg-sakura-mist dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant/60 dark:border-dark-outline-variant/60'
                      }`}
                    >
                      {muscle.isPrimary ? 'Cơ chính' : 'Cơ hỗ trợ'}
                    </span>
                  </div>
                ))}
              </article>
            </section>
          </div>

          {/* Step-by-Step Instructions, Mochi Tip & Action */}
          <div className="lg:col-span-6 flex flex-col gap-section">
            <section className="flex flex-col gap-gutter-md" aria-label="Hướng dẫn thực hiện">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Hướng dẫn từng bước
              </h2>

              <div className="flex flex-col gap-gutter-sm">
                {exercise.steps.map((step) => (
                  <article
                    key={step.stepNumber}
                    className="w-full rounded-lg bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex items-start gap-gutter-md"
                  >
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary font-headline text-title-md shrink-0 tabular-nums">
                      {step.stepNumber}
                    </span>
                    <div className="flex flex-col gap-gutter-xs">
                      <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {step.title}
                      </h3>
                      <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                        {step.description}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            {/* Mochi Cat Tip Card */}
            <section aria-label="Mẹo nhỏ từ mèo Mochi">
              <article className="w-full rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-lg flex items-start gap-gutter-md">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-sakura-blush dark:bg-dark-surface-container-highest text-light-primary dark:text-dark-primary shrink-0">
                  <MaterialIcon name="pets" filled />
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface">
                    Mẹo nhỏ từ mèo Mochi
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant text-pretty">
                    {exercise.mochiTip}
                  </p>
                </div>
              </article>
            </section>

            {/* Primary & Custom Delete Actions */}
            <div className="flex flex-col gap-gutter-sm">
              <button
                type="button"
                onClick={() => onStartExercise(exercise.id)}
                className="w-full min-h-[50px] inline-flex items-center justify-center gap-gutter-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-gutter-xl py-gutter-md transition-colors duration-state-change hover:bg-light-primary-container dark:hover:bg-dark-primary-container active:scale-95"
              >
                <MaterialIcon name="play_arrow" filled />
                <span className="font-label text-label-lg whitespace-nowrap">Tập bài này ngay</span>
              </button>

              {exercise.isCustom && onDeleteExercise && (
                <div className="flex flex-col gap-gutter-xs">
                  {deleteError && (
                    <p
                      role="alert"
                      className="rounded-lg bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container px-gutter-md py-gutter-sm font-body text-body-md"
                    >
                      {deleteError}
                    </p>
                  )}

                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-gutter-xs rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-error dark:text-dark-error border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-sm font-label text-label-md transition-colors hover:bg-light-error-container dark:hover:bg-dark-error-container"
                    >
                      <MaterialIcon name="delete_outline" className="text-body-lg" />
                      <span>Xóa bài tập tự tạo</span>
                    </button>
                  ) : (
                    <div className="rounded-xl bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-gutter-md flex items-center justify-between gap-3">
                      <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                        Xóa bài tập này khỏi thư viện?
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmDelete(false)}
                          className="min-h-[36px] px-3 py-1 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-md"
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => void handleConfirmDelete()}
                          className="min-h-[36px] px-3 py-1 rounded-full bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-label-md disabled:opacity-60"
                        >
                          {isDeleting ? 'Đang xóa...' : 'Xóa'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
