import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { Exercise, MuscleGroupKey } from '../types/api';

export type MuscleRegionId =
  | 'shoulders'
  | 'chest'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'core'
  | 'upperBack'
  | 'lowerBack'
  | 'spine'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'calves'
  | 'hips'
  | 'joints';

export interface MuscleFocusMapProps {
  exercise: Exercise;
  compact?: boolean;
  showMuscleList?: boolean;
}

const REGION_LABELS: Record<MuscleRegionId, string> = {
  shoulders: 'Vai',
  chest: 'Ngực',
  biceps: 'Tay trước',
  triceps: 'Tay sau',
  forearms: 'Cẳng tay',
  core: 'Bụng & Cơ lõi',
  upperBack: 'Lưng trên & Gáy',
  lowerBack: 'Lưng dưới',
  spine: 'Cột sống',
  glutes: 'Mông',
  quads: 'Đùi trước',
  hamstrings: 'Đùi sau',
  calves: 'Bắp chân',
  hips: 'Khớp hông & Đùi trong',
  joints: 'Khớp gối & Cổ chân',
};

const GROUP_FALLBACK_REGIONS: Record<
  Exclude<MuscleGroupKey, 'all'>,
  { primary: MuscleRegionId[]; secondary: MuscleRegionId[] }
> = {
  lower: {
    primary: ['glutes', 'quads'],
    secondary: ['hamstrings', 'calves', 'core'],
  },
  upper: {
    primary: ['shoulders', 'chest', 'biceps'],
    secondary: ['triceps', 'upperBack', 'core'],
  },
  core: {
    primary: ['core', 'lowerBack'],
    secondary: ['upperBack', 'spine'],
  },
  stretch: {
    primary: ['hips', 'hamstrings', 'shoulders'],
    secondary: ['lowerBack', 'calves', 'spine'],
  },
};

function matchRegionsFromText(rawText: string): MuscleRegionId[] {
  const matched = new Set<MuscleRegionId>();
  let text = rawText.toLowerCase();

  // Specific compound Vietnamese phrases first so generic words do not over-match
  const specificRules: Array<[RegExp, MuscleRegionId[]]> = [
    [/đùi\s*trước|quads?/g, ['quads']],
    [/đùi\s*sau|hamstrings?/g, ['hamstrings']],
    [/đùi\s*trong|adductors?/g, ['hips']],
    [/tay\s*trước|biceps?/g, ['biceps']],
    [/tay\s*sau|triceps?/g, ['triceps']],
    [/cẳng\s*tay|cổ\s*tay|forearms?/g, ['forearms']],
    [/bắp\s*chân|calves|calf/g, ['calves']],
    [/cổ\s*chân|đầu\s*gối|khớp\s*gối|ankles?|knees?/g, ['joints']],
    [/lưng\s*trên|traps?|upper\s*back/g, ['upperBack']],
    [/lưng\s*giữa/g, ['upperBack', 'lowerBack']],
    [/lưng\s*dưới|thắt\s*lưng|lower\s*back/g, ['lowerBack']],
    [/cột\s*sống|spine/g, ['spine']],
    [/khớp\s*hông|hông|hips?/g, ['hips']],
    [/cơ\s*lõi|bụng|core|abs?/g, ['core']],
    [/ngực|chest|pecs?/g, ['chest']],
    [/vai|shoulders?|delts?/g, ['shoulders']],
    [/mông|glutes?/g, ['glutes']],
    [/cổ\s*&\s*gáy|gáy/g, ['upperBack']],
  ];

  for (const [pattern, regions] of specificRules) {
    if (pattern.test(text)) {
      regions.forEach((region) => matched.add(region));
      text = text.replace(pattern, ' ');
    }
  }

  // Generic fallbacks for combined group labels (e.g. "Mông & Đùi", "Tay & Vai", "Bụng & Lưng")
  const genericRules: Array<[RegExp, MuscleRegionId[]]> = [
    [/đùi/g, ['quads', 'hamstrings']],
    [/tay/g, ['biceps', 'triceps']],
    [/lưng/g, ['upperBack', 'lowerBack']],
    [/cổ/g, ['upperBack']],
    [/thăng\s*bằng/g, ['core', 'hips']],
  ];

  for (const [pattern, regions] of genericRules) {
    if (pattern.test(text)) {
      regions.forEach((region) => matched.add(region));
    }
  }

  return Array.from(matched);
}

export function getHighlightedMuscleRegions(exercise: Exercise): {
  primary: string[];
  secondary: string[];
} {
  const primarySet = new Set<MuscleRegionId>();
  const secondarySet = new Set<MuscleRegionId>();

  for (const muscle of exercise.targetMuscles ?? []) {
    let regions = matchRegionsFromText(muscle.name);
    if (regions.length === 0 && muscle.role) {
      regions = matchRegionsFromText(muscle.role);
    }

    for (const region of regions) {
      if (muscle.isPrimary) {
        primarySet.add(region);
      } else {
        secondarySet.add(region);
      }
    }
  }

  const groupFallback = GROUP_FALLBACK_REGIONS[exercise.group] ?? GROUP_FALLBACK_REGIONS.lower;

  if (primarySet.size === 0) {
    groupFallback.primary.forEach((region) => primarySet.add(region));
    if (secondarySet.size === 0) {
      groupFallback.secondary.forEach((region) => secondarySet.add(region));
    }
  }

  // Ensure a region is never duplicated in both primary and secondary
  for (const region of primarySet) {
    secondarySet.delete(region);
  }

  return {
    primary: Array.from(primarySet),
    secondary: Array.from(secondarySet),
  };
}

type RegionStatus = 'primary' | 'secondary' | 'idle';

interface BodySilhouetteProps {
  view: 'front' | 'back';
  primaryRegions: Set<string>;
  secondaryRegions: Set<string>;
  selectedRegion: MuscleRegionId | null;
  onSelectRegion: (region: MuscleRegionId) => void;
  prefersReducedMotion: boolean;
  compact: boolean;
}

const BODY_SILHOUETTE_PATH =
  'M 81 54 Q 66 56 50 63 Q 39 68 38 84 L 32 124 L 24 166 Q 20 176 24 184 Q 29 187 33 178 L 36 167 L 45 127 L 53 92 Q 57 112 63 134 Q 57 156 56 178 Q 55 212 60 248 Q 57 278 63 314 Q 58 326 65 330 Q 76 331 78 323 L 77 314 Q 82 280 79 248 Q 86 214 87 192 Q 90 194 93 192 Q 94 214 101 248 Q 98 280 103 314 L 102 323 Q 104 331 115 330 Q 122 326 117 314 Q 123 278 120 248 Q 125 212 124 178 Q 123 156 117 134 Q 123 112 127 92 L 135 127 L 144 167 L 147 178 Q 151 187 156 184 Q 160 176 156 166 L 148 124 L 142 84 Q 141 68 130 63 Q 114 56 99 54 Z';

function BodySilhouetteSvg({
  view,
  primaryRegions,
  secondaryRegions,
  selectedRegion,
  onSelectRegion,
  prefersReducedMotion,
  compact,
}: BodySilhouetteProps) {
  const getStatus = (region: MuscleRegionId): RegionStatus => {
    if (primaryRegions.has(region)) return 'primary';
    if (secondaryRegions.has(region)) return 'secondary';
    return 'idle';
  };

  const renderRegion = (
    region: MuscleRegionId,
    children: React.ReactNode,
    isJointRing = false
  ) => {
    const status = getStatus(region);
    const isSelected = selectedRegion === region;
    const label = REGION_LABELS[region];

    const fillClass = isJointRing
      ? 'fill-transparent'
      : status === 'primary'
        ? 'fill-light-primary dark:fill-dark-primary-container'
        : status === 'secondary'
          ? 'fill-sakura-petal dark:fill-dark-primary/45'
          : 'fill-sakura-mist/75 dark:fill-dark-surface-container-high/75';

    const strokeClass =
      status === 'primary'
        ? 'stroke-light-primary dark:stroke-dark-primary'
        : status === 'secondary'
          ? 'stroke-light-primary/60 dark:stroke-dark-primary/75'
          : 'stroke-light-outline-variant/65 dark:stroke-dark-outline-variant/65';

    const strokeWidth = isJointRing
      ? status === 'primary'
        ? 3.2
        : status === 'secondary'
          ? 2.2
          : 1.2
      : isSelected
        ? 2.2
        : status === 'primary'
          ? 1.5
          : 1;

    const shouldPulse = status === 'primary' && !prefersReducedMotion;

    return (
      <motion.g
        key={`${view}-${region}`}
        role="button"
        tabIndex={0}
        aria-label={`${label}${
          status === 'primary'
            ? ' (Cơ chính)'
            : status === 'secondary'
              ? ' (Cơ hỗ trợ)'
              : ''
        }`}
        onClick={() => onSelectRegion(region)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelectRegion(region);
          }
        }}
        className={`cursor-pointer outline-none transition-colors duration-state-change ${fillClass} ${strokeClass}`}
        style={{ strokeWidth }}
        animate={
          shouldPulse
            ? {
                opacity: [0.76, 1, 0.76],
              }
            : { opacity: status === 'idle' ? 0.65 : 0.96 }
        }
        transition={
          shouldPulse
            ? {
                duration: 2.2,
                repeat: Infinity,
                ease: 'easeInOut',
              }
            : undefined
        }
      >
        <title>
          {label}
          {status === 'primary'
            ? ' — Cơ chính'
            : status === 'secondary'
              ? ' — Cơ hỗ trợ'
              : ''}
        </title>
        {children}
      </motion.g>
    );
  };

  return (
    <div className="flex flex-col items-center gap-gutter-xs rounded-lg bg-light-surface-container-low/75 dark:bg-dark-surface-container/75 border border-light-outline-variant/80 dark:border-dark-outline-variant/80 px-gutter-sm py-gutter-sm">
      <span className="inline-flex items-center rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant/70 dark:border-dark-outline-variant/70 px-gutter-sm py-0.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        {view === 'front' ? 'Mặt trước' : 'Mặt sau'}
      </span>

      <svg
        viewBox="0 0 180 340"
        className={`w-full ${compact ? 'h-44 sm:h-48' : 'h-52 sm:h-60'} select-none`}
        role="img"
        aria-label={`Sơ đồ nhóm cơ ${view === 'front' ? 'mặt trước' : 'mặt sau'}`}
      >
        {/* Base Head, Neck & Body Silhouette */}
        <g className="fill-light-surface-container-lowest dark:fill-dark-surface-container-low stroke-light-outline-variant dark:stroke-dark-outline-variant">
          <ellipse cx="90" cy="27" rx="15" ry="19" strokeWidth="1.5" />
          <path d="M 82 44 L 82 56 Q 90 59 98 56 L 98 44 Z" strokeWidth="1.4" />
          <path d={BODY_SILHOUETTE_PATH} strokeWidth="1.6" strokeLinejoin="round" />
        </g>

        {/* Subtle Anatomical Orientation Guides */}
        {view === 'front' ? (
          <g
            className="stroke-light-outline-variant/55 dark:stroke-dark-outline-variant/55 fill-none"
            strokeWidth="1"
            strokeLinecap="round"
          >
            <path d="M 74 63 Q 90 67 106 63" />
            <line x1="90" y1="68" x2="90" y2="160" strokeDasharray="2 3" />
          </g>
        ) : (
          <g
            className="stroke-light-outline-variant/55 dark:stroke-dark-outline-variant/55 fill-none"
            strokeWidth="1"
            strokeLinecap="round"
          >
            {/* Back-of-head hairline contour */}
            <path d="M 76 26 Q 90 36 104 26" />
            {/* Shoulder blade subtle arcs */}
            <path d="M 65 74 Q 72 86 79 94" />
            <path d="M 115 74 Q 108 86 101 94" />
          </g>
        )}

        {/* Muscle Regions */}
        {view === 'front' ? (
          <>
            {renderRegion(
              'shoulders',
              <>
                <path d="M 54 64 Q 42 68 41 84 Q 47 89 55 83 Q 59 72 54 64 Z" />
                <path d="M 126 64 Q 138 68 139 84 Q 133 89 125 83 Q 121 72 126 64 Z" />
              </>
            )}

            {renderRegion(
              'chest',
              <>
                <path d="M 60 72 Q 74 68 87 74 L 87 96 Q 72 101 59 91 Q 56 80 60 72 Z" />
                <path d="M 120 72 Q 106 68 93 74 L 93 96 Q 108 101 121 91 Q 124 80 120 72 Z" />
              </>
            )}

            {renderRegion(
              'biceps',
              <>
                <path d="M 42 88 Q 50 87 52 96 L 45 123 Q 38 124 36 116 Z" />
                <path d="M 138 88 Q 130 87 128 96 L 135 123 Q 142 124 144 116 Z" />
              </>
            )}

            {renderRegion(
              'forearms',
              <>
                <path d="M 35 129 Q 42 128 43 136 L 35 163 Q 29 164 28 156 Z" />
                <path d="M 145 129 Q 138 128 137 136 L 145 163 Q 151 164 152 156 Z" />
              </>
            )}

            {renderRegion(
              'core',
              <>
                <path d="M 74 103 Q 90 100 106 103 Q 108 130 104 159 Q 90 164 76 159 Q 72 130 74 103 Z" />
                <path d="M 64 112 Q 70 112 71 132 Q 71 148 67 154 Q 61 144 64 112 Z" />
                <path d="M 116 112 Q 110 112 109 132 Q 109 148 113 154 Q 119 144 116 112 Z" />
                {/* Subtle abdominal segment lines */}
                <line x1="77" y1="120" x2="103" y2="120" strokeWidth="0.8" opacity="0.45" />
                <line x1="77" y1="136" x2="103" y2="136" strokeWidth="0.8" opacity="0.45" />
                <line x1="79" y1="150" x2="101" y2="150" strokeWidth="0.8" opacity="0.45" />
              </>
            )}

            {renderRegion(
              'hips',
              <>
                <path d="M 61 164 Q 69 166 74 176 L 84 188 Q 85 206 79 220 Q 75 204 68 186 Q 59 175 61 164 Z" />
                <path d="M 119 164 Q 111 166 106 176 L 96 188 Q 95 206 101 220 Q 105 204 112 186 Q 121 175 119 164 Z" />
              </>
            )}

            {renderRegion(
              'quads',
              <>
                <path d="M 60 183 Q 71 182 78 194 Q 82 218 76 240 Q 67 244 62 236 Q 57 208 60 183 Z" />
                <path d="M 120 183 Q 109 182 102 194 Q 98 218 104 240 Q 113 244 118 236 Q 123 208 120 183 Z" />
              </>
            )}

            {renderRegion(
              'joints',
              <>
                <circle cx="69" cy="249" r="7.5" />
                <circle cx="111" cy="249" r="7.5" />
                <circle cx="70" cy="314" r="6" />
                <circle cx="110" cy="314" r="6" />
              </>,
              true
            )}
          </>
        ) : (
          <>
            {renderRegion(
              'shoulders',
              <>
                <path d="M 54 64 Q 42 68 41 84 Q 47 89 55 83 Q 59 72 54 64 Z" />
                <path d="M 126 64 Q 138 68 139 84 Q 133 89 125 83 Q 121 72 126 64 Z" />
              </>
            )}

            {renderRegion(
              'upperBack',
              <>
                <path d="M 84 53 L 60 65 Q 57 86 64 114 Q 75 118 85 114 L 85 60 Z" />
                <path d="M 96 53 L 120 65 Q 123 86 116 114 Q 105 118 95 114 L 95 60 Z" />
              </>
            )}

            {renderRegion(
              'triceps',
              <>
                <path d="M 42 88 Q 50 87 52 96 L 45 123 Q 38 124 36 116 Z" />
                <path d="M 138 88 Q 130 87 128 96 L 135 123 Q 142 124 144 116 Z" />
              </>
            )}

            {renderRegion(
              'forearms',
              <>
                <path d="M 35 129 Q 42 128 43 136 L 35 163 Q 29 164 28 156 Z" />
                <path d="M 145 129 Q 138 128 137 136 L 145 163 Q 151 164 152 156 Z" />
              </>
            )}

            {renderRegion(
              'lowerBack',
              <>
                <path d="M 68 120 Q 78 119 85 122 L 85 154 Q 75 158 67 151 Z" />
                <path d="M 112 120 Q 102 119 95 122 L 95 154 Q 105 158 113 151 Z" />
              </>
            )}

            {renderRegion(
              'spine',
              <>
                <rect x="86.5" y="54" width="7" height="104" rx="3.5" />
                <line x1="87" y1="68" x2="93" y2="68" strokeWidth="0.9" opacity="0.55" />
                <line x1="87" y1="82" x2="93" y2="82" strokeWidth="0.9" opacity="0.55" />
                <line x1="87" y1="96" x2="93" y2="96" strokeWidth="0.9" opacity="0.55" />
                <line x1="87" y1="110" x2="93" y2="110" strokeWidth="0.9" opacity="0.55" />
                <line x1="87" y1="124" x2="93" y2="124" strokeWidth="0.9" opacity="0.55" />
                <line x1="87" y1="138" x2="93" y2="138" strokeWidth="0.9" opacity="0.55" />
              </>
            )}

            {renderRegion(
              'hips',
              <>
                <path d="M 58 165 Q 61 174 59 187 Q 55 178 58 165 Z" />
                <path d="M 122 165 Q 119 174 121 187 Q 125 178 122 165 Z" />
              </>
            )}

            {renderRegion(
              'glutes',
              <>
                <path d="M 61 161 Q 75 157 88 164 L 87 192 Q 70 198 59 186 Q 56 172 61 161 Z" />
                <path d="M 119 161 Q 105 157 92 164 L 93 192 Q 110 198 121 186 Q 124 172 119 161 Z" />
              </>
            )}

            {renderRegion(
              'hamstrings',
              <>
                <path d="M 62 197 Q 74 200 84 198 Q 83 224 77 242 Q 67 244 62 235 Q 59 214 62 197 Z" />
                <path d="M 118 197 Q 106 200 96 198 Q 97 224 103 242 Q 113 244 118 235 Q 121 214 118 197 Z" />
              </>
            )}

            {renderRegion(
              'calves',
              <>
                <path d="M 62 258 Q 70 254 78 260 Q 80 280 73 298 Q 66 298 61 282 Q 59 268 62 258 Z" />
                <path d="M 118 258 Q 110 254 102 260 Q 100 280 107 298 Q 114 298 119 282 Q 121 268 118 258 Z" />
              </>
            )}

            {renderRegion(
              'joints',
              <>
                <circle cx="69" cy="249" r="7.5" />
                <circle cx="111" cy="249" r="7.5" />
                <circle cx="70" cy="314" r="6" />
                <circle cx="110" cy="314" r="6" />
              </>,
              true
            )}
          </>
        )}
      </svg>
    </div>
  );
}

export function MuscleFocusMap({
  exercise,
  compact = false,
  showMuscleList = true,
}: MuscleFocusMapProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [selectedRegion, setSelectedRegion] = useState<MuscleRegionId | null>(null);

  const { primary, secondary } = useMemo(
    () => getHighlightedMuscleRegions(exercise),
    [exercise]
  );

  const primarySet = useMemo(() => new Set(primary), [primary]);
  const secondarySet = useMemo(() => new Set(secondary), [secondary]);

  const handleSelectRegion = (region: MuscleRegionId) => {
    setSelectedRegion((prev) => (prev === region ? null : region));
  };

  const selectedStatus: RegionStatus | null = selectedRegion
    ? primarySet.has(selectedRegion)
      ? 'primary'
      : secondarySet.has(selectedRegion)
        ? 'secondary'
        : 'idle'
    : null;

  return (
    <div
      className={`w-full rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant ${
        compact ? 'p-gutter-md gap-gutter-sm' : 'p-gutter-lg gap-gutter-md'
      } flex flex-col`}
      aria-label={`Sơ đồ nhóm cơ tập trung cho ${exercise.name}`}
    >
      {/* Header & Compact Legend */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
        <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
          Vùng cơ tác động
        </span>

        <div className="flex items-center gap-gutter-md" aria-label="Chú thích màu nhóm cơ">
          <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
            <span
              className="w-2.5 h-2.5 rounded-full bg-light-primary dark:bg-dark-primary-container ring-2 ring-sakura-blush dark:ring-dark-primary/30"
              aria-hidden="true"
            />
            Cơ chính
          </span>
          <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span
              className="w-2.5 h-2.5 rounded-full bg-sakura-petal dark:bg-dark-primary/45 border border-light-primary/40 dark:border-dark-primary/60"
              aria-hidden="true"
            />
            Cơ hỗ trợ
          </span>
        </div>
      </div>

      {/* Dual Front & Back Anatomical SVGs */}
      <div className="grid grid-cols-2 gap-gutter-sm">
        <BodySilhouetteSvg
          view="front"
          primaryRegions={primarySet}
          secondaryRegions={secondarySet}
          selectedRegion={selectedRegion}
          onSelectRegion={handleSelectRegion}
          prefersReducedMotion={prefersReducedMotion}
          compact={compact}
        />
        <BodySilhouetteSvg
          view="back"
          primaryRegions={primarySet}
          secondaryRegions={secondarySet}
          selectedRegion={selectedRegion}
          onSelectRegion={handleSelectRegion}
          prefersReducedMotion={prefersReducedMotion}
          compact={compact}
        />
      </div>

      {/* Highlighted Region Tags / Interactive Callout */}
      <div className="flex flex-wrap items-center gap-1.5">
        {selectedRegion && selectedStatus && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sakura-mist dark:bg-dark-surface-container-high border border-light-primary/30 dark:border-dark-primary/40 px-gutter-sm py-0.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
            <span>{REGION_LABELS[selectedRegion]}:</span>
            <span className="text-light-primary dark:text-dark-primary">
              {selectedStatus === 'primary'
                ? 'Cơ chính'
                : selectedStatus === 'secondary'
                  ? 'Cơ hỗ trợ'
                  : 'Thư giãn'}
            </span>
          </span>
        )}

        {!selectedRegion && (
          <>
            {primary.map((regionId) => (
              <button
                key={`chip-p-${regionId}`}
                type="button"
                onClick={() => handleSelectRegion(regionId as MuscleRegionId)}
                className="inline-flex items-center gap-1 rounded-full bg-light-primary/10 dark:bg-dark-primary-container/20 border border-light-primary/30 dark:border-dark-primary/40 px-2.5 py-0.5 font-label text-label-sm text-light-primary dark:text-dark-primary transition-colors hover:bg-light-primary/15 dark:hover:bg-dark-primary-container/30"
              >
                <span
                  className="w-1.5 h-1.5 rounded-full bg-light-primary dark:bg-dark-primary-container"
                  aria-hidden="true"
                />
                {REGION_LABELS[regionId as MuscleRegionId] ?? regionId}
              </button>
            ))}
            {secondary.map((regionId) => (
              <button
                key={`chip-s-${regionId}`}
                type="button"
                onClick={() => handleSelectRegion(regionId as MuscleRegionId)}
                className="inline-flex items-center gap-1 rounded-full bg-sakura-mist dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant px-2.5 py-0.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant transition-colors hover:bg-sakura-blush/60 dark:hover:bg-dark-surface-container-high"
              >
                <span
                  className="w-1.5 h-1.5 rounded-full bg-sakura-petal dark:bg-dark-primary/50"
                  aria-hidden="true"
                />
                {REGION_LABELS[regionId as MuscleRegionId] ?? regionId}
              </button>
            ))}
          </>
        )}
      </div>

      {/* Detailed Muscle Roles List */}
      {showMuscleList && exercise.targetMuscles.length > 0 && (
        <ul
          className="flex flex-col gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant/70 dark:border-dark-outline-variant/70"
          aria-label="Danh sách nhóm cơ chi tiết"
        >
          {exercise.targetMuscles.map((muscle) => (
            <li
              key={muscle.name}
              className="flex items-center justify-between gap-gutter-sm py-1"
            >
              <div className="flex items-center gap-gutter-sm min-w-0">
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                    muscle.isPrimary
                      ? 'bg-light-primary dark:bg-dark-primary-container'
                      : 'bg-sakura-petal dark:bg-dark-primary/45'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                  <strong className="font-title">{muscle.name}</strong>
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {' '}
                    — {muscle.role}
                  </span>
                </span>
              </div>

              <span
                className={`shrink-0 rounded-full px-2 py-0.5 font-label text-label-sm ${
                  muscle.isPrimary
                    ? 'bg-light-primary/12 dark:bg-dark-primary-container/25 text-light-primary dark:text-dark-primary'
                    : 'bg-sakura-mist dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant/60 dark:border-dark-outline-variant/60'
                }`}
              >
                {muscle.isPrimary ? 'Cơ chính' : 'Cơ hỗ trợ'}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
