import React, { useEffect, useId, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { Exercise, MuscleGroupKey } from '../types/api';
import { MaterialIcon } from './SakuraMedia';

export interface ExerciseMotionDemoProps {
  exercise: Exercise;
  isPaused?: boolean;
  compact?: boolean;
}

type MotionSceneId =
  | 'bodyweight-squat'
  | 'glute-bridge'
  | 'reverse-lunge'
  | 'calf-raise'
  | 'light-shoulder-press'
  | 'wall-pushup'
  | 'bicep-curl-light'
  | 'tricep-kickback-light'
  | 'cat-cow'
  | 'slow-crunch'
  | 'bird-dog'
  | 'dead-bug'
  | 'warmup-joints'
  | 'hamstring-stretch'
  | 'child-pose'
  | 'hip-opener'
  | 'shoulder-chest-stretch';

type BreathType = 'inhale' | 'exhale' | 'hold';

interface PhaseSpec {
  until: number;
  label: string;
  breath: BreathType;
}

interface SceneMeta {
  duration: number;
  cueTitle: string;
  staticLabel: string;
  needsMat: boolean;
  phases: PhaseSpec[];
}

const KNOWN_SCENES = new Set<MotionSceneId>([
  'bodyweight-squat',
  'glute-bridge',
  'reverse-lunge',
  'calf-raise',
  'light-shoulder-press',
  'wall-pushup',
  'bicep-curl-light',
  'tricep-kickback-light',
  'cat-cow',
  'slow-crunch',
  'bird-dog',
  'dead-bug',
  'warmup-joints',
  'hamstring-stretch',
  'child-pose',
  'hip-opener',
  'shoulder-chest-stretch',
]);

const GROUP_FALLBACK_SCENE: Record<Exclude<MuscleGroupKey, 'all'>, MotionSceneId> = {
  lower: 'bodyweight-squat',
  upper: 'light-shoulder-press',
  core: 'cat-cow',
  stretch: 'warmup-joints',
};

const SCENE_META: Record<MotionSceneId, SceneMeta> = {
  'bodyweight-squat': {
    duration: 4.0,
    cueTitle: 'Đẩy hông ra sau • Gối hướng theo mũi chân',
    staticLabel: 'Tư thế chuẩn • Lưng thẳng, hạ hông êm',
    needsMat: false,
    phases: [
      { until: 0.42, label: 'Hít vào • Hạ hông chậm', breath: 'inhale' },
      { until: 0.56, label: 'Giữ thăng bằng • Lưng thẳng', breath: 'hold' },
      { until: 1.0, label: 'Thở ra • Đạp gót đứng lên', breath: 'exhale' },
    ],
  },
  'glute-bridge': {
    duration: 4.0,
    cueTitle: 'Nhấn gót chân • Siết mông nâng hông thẳng hàng',
    staticLabel: 'Tư thế chuẩn • Vai, hông và gối thẳng',
    needsMat: true,
    phases: [
      { until: 0.42, label: 'Thở ra • Siết mông nâng hông', breath: 'exhale' },
      { until: 0.62, label: 'Giữ 1 giây • Không võng lưng', breath: 'hold' },
      { until: 1.0, label: 'Hít vào • Hạ hông chậm rãi', breath: 'inhale' },
    ],
  },
  'reverse-lunge': {
    duration: 4.2,
    cueTitle: 'Bước lùi êm • Gối trước thẳng hàng cổ chân',
    staticLabel: 'Tư thế chuẩn • Thân trên giữ thẳng',
    needsMat: false,
    phases: [
      { until: 0.42, label: 'Hít vào • Bước lùi & hạ gối', breath: 'inhale' },
      { until: 0.56, label: 'Giữ vững • Gối trước vuông góc', breath: 'hold' },
      { until: 1.0, label: 'Thở ra • Thu chân đứng thẳng', breath: 'exhale' },
    ],
  },
  'calf-raise': {
    duration: 3.4,
    cueTitle: 'Nhón cao gót chân • Hạ xuống có kiểm soát',
    staticLabel: 'Tư thế chuẩn • Nhón gót giữ 1 giây',
    needsMat: false,
    phases: [
      { until: 0.38, label: 'Thở ra • Nhón cao gót chân', breath: 'exhale' },
      { until: 0.58, label: 'Giữ 1 giây • Siết bắp chân', breath: 'hold' },
      { until: 1.0, label: 'Hít vào • Hạ gót thật chậm', breath: 'inhale' },
    ],
  },
  'light-shoulder-press': {
    duration: 3.8,
    cueTitle: 'Đẩy tạ thẳng lên trần • Không rụt vai',
    staticLabel: 'Tư thế chuẩn • Khuỷu tay mềm không khóa',
    needsMat: false,
    phases: [
      { until: 0.42, label: 'Thở ra • Đẩy tạ thẳng lên', breath: 'exhale' },
      { until: 0.54, label: 'Giữ nhẹ • Vai thư giãn', breath: 'hold' },
      { until: 1.0, label: 'Hít vào • Hạ tạ ngang tầm tai', breath: 'inhale' },
    ],
  },
  'wall-pushup': {
    duration: 3.8,
    cueTitle: 'Tay ngang vai trên tường • Giữ người thẳng',
    staticLabel: 'Tư thế chuẩn • Gót bám sàn, gập khuỷu êm',
    needsMat: false,
    phases: [
      { until: 0.45, label: 'Hít vào • Đưa ngực gần tường', breath: 'inhale' },
      { until: 0.56, label: 'Giữ thân thẳng • Bám chắc gót', breath: 'hold' },
      { until: 1.0, label: 'Thở ra • Đẩy người trở lại', breath: 'exhale' },
    ],
  },
  'bicep-curl-light': {
    duration: 3.6,
    cueTitle: 'Ép sát khuỷu tay bên sườn • Không đung đưa lưng',
    staticLabel: 'Tư thế chuẩn • Khuỷu tay cố định',
    needsMat: false,
    phases: [
      { until: 0.44, label: 'Thở ra • Cuốn tay ngang vai', breath: 'exhale' },
      { until: 0.56, label: 'Giữ khuỷu sát sườn', breath: 'hold' },
      { until: 1.0, label: 'Hít vào • Duỗi tay có kiểm soát', breath: 'inhale' },
    ],
  },
  'tricep-kickback-light': {
    duration: 3.6,
    cueTitle: 'Giữ khuỷu cố định • Duỗi thẳng cẳng tay ra sau',
    staticLabel: 'Tư thế chuẩn • Lưng thẳng, duỗi tay sau',
    needsMat: false,
    phases: [
      { until: 0.42, label: 'Thở ra • Duỗi thẳng tay ra sau', breath: 'exhale' },
      { until: 0.58, label: 'Giữ 1 giây • Siết bắp tay sau', breath: 'hold' },
      { until: 1.0, label: 'Hít vào • Thu tay về góc vuông', breath: 'inhale' },
    ],
  },
  'cat-cow': {
    duration: 4.8,
    cueTitle: 'Chuyển động chậm theo hơi thở • Mềm dẻo cột sống',
    staticLabel: 'Tư thế chuẩn • Tay dưới vai, gối dưới hông',
    needsMat: true,
    phases: [
      { until: 0.45, label: 'Hít vào • Mở ngực (Tư thế Bò)', breath: 'inhale' },
      { until: 0.9, label: 'Thở ra • Cong lưng (Tư thế Mèo)', breath: 'exhale' },
      { until: 1.0, label: 'Chuyển nhịp chậm rãi', breath: 'hold' },
    ],
  },
  'slow-crunch': {
    duration: 3.8,
    cueTitle: 'Siết nhẹ bụng nhấc vai • Giữ cổ luôn thả lỏng',
    staticLabel: 'Tư thế chuẩn • Chừa khoảng trống dưới cằm',
    needsMat: true,
    phases: [
      { until: 0.42, label: 'Thở ra • Nhấc nhẹ vai lên', breath: 'exhale' },
      { until: 0.56, label: 'Giữ cổ thả lỏng • Siết bụng', breath: 'hold' },
      { until: 1.0, label: 'Hít vào • Hạ vai xuống thật êm', breath: 'inhale' },
    ],
  },
  'bird-dog': {
    duration: 4.4,
    cueTitle: 'Vươn dài tay và chân đối xứng • Giữ hông cân bằng',
    staticLabel: 'Tư thế chuẩn • Tay chân song song sàn',
    needsMat: true,
    phases: [
      { until: 0.42, label: 'Thở ra • Vươn tay & chân đối xứng', breath: 'exhale' },
      { until: 0.62, label: 'Giữ thăng bằng • Không võng lưng', breath: 'hold' },
      { until: 1.0, label: 'Hít vào • Thu về tư thế cái bàn', breath: 'inhale' },
    ],
  },
  'dead-bug': {
    duration: 4.4,
    cueTitle: 'Áp nhẹ thắt lưng xuống thảm • Hạ tay chân đối bên',
    staticLabel: 'Tư thế chuẩn • Lưng dưới áp sát thảm',
    needsMat: true,
    phases: [
      { until: 0.42, label: 'Thở ra • Hạ tay & chân đối bên', breath: 'exhale' },
      { until: 0.56, label: 'Giữ thắt lưng áp sát thảm', breath: 'hold' },
      { until: 1.0, label: 'Hít vào • Đưa về giữa góc 90°', breath: 'inhale' },
    ],
  },
  'warmup-joints': {
    duration: 4.0,
    cueTitle: 'Xoay tròn vai chậm rãi • Nâng gối làm ấm cơ thể',
    staticLabel: 'Tư thế chuẩn • Thả lỏng cổ vai và khớp gối',
    needsMat: false,
    phases: [
      { until: 0.5, label: 'Hít vào • Xoay vai & nâng gối nhẹ', breath: 'inhale' },
      { until: 1.0, label: 'Thở ra • Đổi bên nhẹ nhàng', breath: 'exhale' },
    ],
  },
  'hamstring-stretch': {
    duration: 4.8,
    cueTitle: 'Gập nhẹ từ hông • Chỉ cần căng dịu thoải mái',
    staticLabel: 'Tư thế chuẩn • Duỗi thẳng chân, lưng dài',
    needsMat: true,
    phases: [
      { until: 0.45, label: 'Thở ra • Vươn nhẹ về mũi chân', breath: 'exhale' },
      { until: 0.75, label: 'Giữ thở đều • Giãn dịu đùi sau', breath: 'hold' },
      { until: 1.0, label: 'Hít vào • Thả lỏng người từ từ', breath: 'inhale' },
    ],
  },
  'child-pose': {
    duration: 4.8,
    cueTitle: 'Ngồi trên gót chân • Vươn dài tay thả lỏng lưng vai',
    staticLabel: 'Tư thế chuẩn • Hít thở sâu thư giãn toàn thân',
    needsMat: true,
    phases: [
      { until: 0.48, label: 'Hít sâu • Mở rộng lưng & lồng ngực', breath: 'inhale' },
      { until: 1.0, label: 'Thở chậm • Thả mềm vai xuống thảm', breath: 'exhale' },
    ],
  },
  'hip-opener': {
    duration: 4.4,
    cueTitle: 'Áp hai lòng bàn chân • Thả lỏng gối mở cánh bướm',
    staticLabel: 'Tư thế chuẩn • Giữ cột sống vươn thẳng',
    needsMat: true,
    phases: [
      { until: 0.45, label: 'Hít vào • Giữ lưng thẳng tự nhiên', breath: 'inhale' },
      { until: 1.0, label: 'Thở ra • Mở dịu khớp hông', breath: 'exhale' },
    ],
  },
  'shoulder-chest-stretch': {
    duration: 4.4,
    cueTitle: 'Đan nhẹ tay sau lưng • Kéo vai ra sau mở lồng ngực',
    staticLabel: 'Tư thế chuẩn • Mở rộng ngực trước êm ái',
    needsMat: false,
    phases: [
      { until: 0.45, label: 'Hít vào • Kéo vai mở rộng ngực', breath: 'inhale' },
      { until: 0.75, label: 'Giữ tư thế • Thở sâu thư giãn', breath: 'hold' },
      { until: 1.0, label: 'Thở ra • Thả lỏng cánh tay', breath: 'exhale' },
    ],
  },
};

const PALETTE = {
  fur: '#FFFDF9',
  furStroke: '#D9B6BC',
  innerEar: '#FFB2BE',
  blush: '#FFB2BE',
  top: '#CA4465',
  topStroke: '#9E2444',
  shorts: '#574144',
  shortsStroke: '#3B2D2F',
  face: '#3B2D2F',
  sakuraAccent: '#EF5F80',
  sakuraLight: '#FFE9EA',
  dumbbellPlate: '#EF5F80',
  dumbbellStroke: '#A92A4D',
  dumbbellBar: '#F4DDDF',
  matFill: '#FFD9DE',
  matStroke: '#CA4465',
  wallFill: '#F4DDDF',
  wallStroke: '#C6A3A8',
  guidePrimary: '#CA4465',
  guideCalm: '#4E7F5E',
  jointRing: '#EF5F80',
};

function resolveMotionScene(exercise: Exercise): { sceneId: MotionSceneId; isFallback: boolean } {
  if (KNOWN_SCENES.has(exercise.id as MotionSceneId)) {
    return { sceneId: exercise.id as MotionSceneId, isFallback: false };
  }
  const fallback = GROUP_FALLBACK_SCENE[exercise.group] ?? 'warmup-joints';
  return { sceneId: fallback, isFallback: true };
}

function getPhaseAtProgress(phases: PhaseSpec[], progress: number): PhaseSpec {
  for (const phase of phases) {
    if (progress <= phase.until) {
      return phase;
    }
  }
  return phases[phases.length - 1];
}

interface MochiHeadProps {
  x: number | number[];
  y: number | number[];
  rotate?: number | number[];
  variant?: 'front' | 'side-right' | 'side-left';
  happyEyes?: boolean;
  duration: number;
  times?: number[];
  playing: boolean;
}

function MochiHead({
  x,
  y,
  rotate = 0,
  variant = 'front',
  happyEyes = false,
  duration,
  times,
  playing,
}: MochiHeadProps) {
  const staticX = Array.isArray(x) ? x[1] ?? x[0] : x;
  const staticY = Array.isArray(y) ? y[1] ?? y[0] : y;
  const staticRot = Array.isArray(rotate) ? rotate[1] ?? rotate[0] : rotate;

  const isSide = variant !== 'front';
  const dir = variant === 'side-left' ? -1 : 1;

  return (
    <motion.g
      initial={{ x: staticX, y: staticY, rotate: staticRot }}
      animate={
        playing
          ? { x, y, rotate }
          : { x: staticX, y: staticY, rotate: staticRot }
      }
      transition={
        playing
          ? { duration, repeat: Infinity, ease: 'easeInOut', times }
          : { duration: 0.2 }
      }
      style={{ transformOrigin: '0px 0px' }}
    >
      {/* Ears */}
      {!isSide ? (
        <>
          <path
            d="M -14 -10 L -18 -24 L -5 -16 Z"
            fill={PALETTE.fur}
            stroke={PALETTE.furStroke}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <path d="M -13 -12 L -16 -21 L -7 -16 Z" fill={PALETTE.innerEar} />
          <path
            d="M 14 -10 L 18 -24 L 5 -16 Z"
            fill={PALETTE.fur}
            stroke={PALETTE.furStroke}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <path d="M 13 -12 L 16 -21 L 7 -16 Z" fill={PALETTE.innerEar} />
        </>
      ) : (
        <>
          <path
            d={`M ${-6 * dir} -12 L ${-10 * dir} -25 L ${2 * dir} -16 Z`}
            fill={PALETTE.fur}
            stroke={PALETTE.furStroke}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <path
            d={`M ${2 * dir} -12 L ${-1 * dir} -23 L ${9 * dir} -15 Z`}
            fill={PALETTE.fur}
            stroke={PALETTE.furStroke}
            strokeWidth={1.6}
            strokeLinejoin="round"
          />
          <path
            d={`M ${2 * dir} -13 L ${0 * dir} -20 L ${7 * dir} -15 Z`}
            fill={PALETTE.innerEar}
          />
        </>
      )}

      {/* Mochi Round Head */}
      <ellipse
        cx={0}
        cy={0}
        rx={isSide ? 18 : 20}
        ry={16}
        fill={PALETTE.fur}
        stroke={PALETTE.furStroke}
        strokeWidth={1.7}
      />

      {/* Sakura Headband / Blossom */}
      <g transform={`translate(${isSide ? -7 * dir : 12}, -13) scale(0.75)`}>
        <circle cx={0} cy={-4} r={3.2} fill={PALETTE.sakuraAccent} />
        <circle cx={3.8} cy={-1.2} r={3.2} fill={PALETTE.sakuraAccent} />
        <circle cx={2.4} cy={3.2} r={3.2} fill={PALETTE.sakuraAccent} />
        <circle cx={-2.4} cy={3.2} r={3.2} fill={PALETTE.sakuraAccent} />
        <circle cx={-3.8} cy={-1.2} r={3.2} fill={PALETTE.sakuraAccent} />
        <circle cx={0} cy={0} r={2} fill="#FFF8E1" />
      </g>

      {/* Facial features */}
      {!isSide ? (
        <>
          {/* Cheeks */}
          <ellipse cx={-10} cy={4} rx={3.6} ry={2.1} fill={PALETTE.blush} opacity={0.7} />
          <ellipse cx={10} cy={4} rx={3.6} ry={2.1} fill={PALETTE.blush} opacity={0.7} />
          {/* Eyes */}
          {happyEyes ? (
            <>
              <path
                d="M -9 -1 Q -6.5 -4 -4 -1"
                fill="none"
                stroke={PALETTE.face}
                strokeWidth={1.8}
                strokeLinecap="round"
              />
              <path
                d="M 4 -1 Q 6.5 -4 9 -1"
                fill="none"
                stroke={PALETTE.face}
                strokeWidth={1.8}
                strokeLinecap="round"
              />
            </>
          ) : (
            <>
              <circle cx={-6.5} cy={-1.5} r={2.1} fill={PALETTE.face} />
              <circle cx={6.5} cy={-1.5} r={2.1} fill={PALETTE.face} />
              <circle cx={-7.1} cy={-2.2} r={0.7} fill="#FFFFFF" />
              <circle cx={5.9} cy={-2.2} r={0.7} fill="#FFFFFF" />
            </>
          )}
          {/* Tiny Cat Nose & Mouth */}
          <path
            d="M -3.5 3.5 Q -1.8 5.5 0 3.5 Q 1.8 5.5 3.5 3.5"
            fill="none"
            stroke={PALETTE.face}
            strokeWidth={1.4}
            strokeLinecap="round"
          />
          <polygon points="-1.5,1.8 1.5,1.8 0,3.2" fill={PALETTE.sakuraAccent} />
          {/* Whiskers */}
          <line x1={-15} y1={1} x2={-21} y2={0} stroke={PALETTE.furStroke} strokeWidth={1.1} strokeLinecap="round" />
          <line x1={-15} y1={4} x2={-21} y2={5} stroke={PALETTE.furStroke} strokeWidth={1.1} strokeLinecap="round" />
          <line x1={15} y1={1} x2={21} y2={0} stroke={PALETTE.furStroke} strokeWidth={1.1} strokeLinecap="round" />
          <line x1={15} y1={4} x2={21} y2={5} stroke={PALETTE.furStroke} strokeWidth={1.1} strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx={6 * dir} cy={4} rx={3.5} ry={2} fill={PALETTE.blush} opacity={0.7} />
          {happyEyes ? (
            <path
              d={`M ${6 * dir} -1 Q ${9 * dir} -4 ${12 * dir} -1`}
              fill="none"
              stroke={PALETTE.face}
              strokeWidth={1.8}
              strokeLinecap="round"
            />
          ) : (
            <>
              <circle cx={9 * dir} cy={-1.5} r={2.1} fill={PALETTE.face} />
              <circle cx={8.4 * dir} cy={-2.2} r={0.7} fill="#FFFFFF" />
            </>
          )}
          <polygon
            points={`${16 * dir},1 ${18 * dir},2.5 ${15 * dir},3.2`}
            fill={PALETTE.sakuraAccent}
          />
          <line
            x1={10 * dir}
            y1={4}
            x2={17 * dir}
            y2={4.5}
            stroke={PALETTE.furStroke}
            strokeWidth={1.1}
            strokeLinecap="round"
          />
          <line
            x1={10 * dir}
            y1={6}
            x2={16 * dir}
            y2={7.5}
            stroke={PALETTE.furStroke}
            strokeWidth={1.1}
            strokeLinecap="round"
          />
        </>
      )}
    </motion.g>
  );
}

interface AnimatedSegmentProps {
  x1: number | number[];
  y1: number | number[];
  x2: number | number[];
  y2: number | number[];
  width?: number;
  fillColor?: string;
  outlineColor?: string;
  duration: number;
  times?: number[];
  playing: boolean;
  showEndPaw?: boolean;
  pawRadius?: number;
}

function AnimatedSegment({
  x1,
  y1,
  x2,
  y2,
  width = 9,
  fillColor = PALETTE.fur,
  outlineColor = PALETTE.furStroke,
  duration,
  times,
  playing,
  showEndPaw = false,
  pawRadius = 4.6,
}: AnimatedSegmentProps) {
  const sx1 = Array.isArray(x1) ? x1[1] ?? x1[0] : x1;
  const sy1 = Array.isArray(y1) ? y1[1] ?? y1[0] : y1;
  const sx2 = Array.isArray(x2) ? x2[1] ?? x2[0] : x2;
  const sy2 = Array.isArray(y2) ? y2[1] ?? y2[0] : y2;

  const animTarget = playing ? { x1, y1, x2, y2 } : { x1: sx1, y1: sy1, x2: sx2, y2: sy2 };
  const transition = playing
    ? { duration, repeat: Infinity, ease: 'easeInOut' as const, times }
    : { duration: 0.2 };

  return (
    <g>
      <motion.line
        initial={{ x1: sx1, y1: sy1, x2: sx2, y2: sy2 }}
        animate={animTarget}
        transition={transition}
        stroke={outlineColor}
        strokeWidth={width + 2.8}
        strokeLinecap="round"
      />
      <motion.line
        initial={{ x1: sx1, y1: sy1, x2: sx2, y2: sy2 }}
        animate={animTarget}
        transition={transition}
        stroke={fillColor}
        strokeWidth={width}
        strokeLinecap="round"
      />
      {showEndPaw && (
        <motion.circle
          initial={{ cx: sx2, cy: sy2 }}
          animate={playing ? { cx: x2, cy: y2 } : { cx: sx2, cy: sy2 }}
          transition={transition}
          r={pawRadius}
          fill={PALETTE.fur}
          stroke={PALETTE.furStroke}
          strokeWidth={1.4}
        />
      )}
    </g>
  );
}

interface JointHighlightProps {
  cx: number | number[];
  cy: number | number[];
  duration: number;
  times?: number[];
  playing: boolean;
  color?: string;
}

function JointHighlight({
  cx,
  cy,
  duration,
  times,
  playing,
  color = PALETTE.jointRing,
}: JointHighlightProps) {
  const scx = Array.isArray(cx) ? cx[1] ?? cx[0] : cx;
  const scy = Array.isArray(cy) ? cy[1] ?? cy[0] : cy;

  return (
    <g pointerEvents="none">
      <motion.circle
        initial={{ cx: scx, cy: scy, r: 8, opacity: 0.35 }}
        animate={
          playing
            ? { cx, cy, r: [6, 11, 6], opacity: [0.22, 0.55, 0.22] }
            : { cx: scx, cy: scy, r: 8, opacity: 0.35 }
        }
        transition={
          playing
            ? {
                cx: { duration, repeat: Infinity, ease: 'easeInOut', times },
                cy: { duration, repeat: Infinity, ease: 'easeInOut', times },
                r: { duration: 1.8, repeat: Infinity, ease: 'easeInOut' },
                opacity: { duration: 1.8, repeat: Infinity, ease: 'easeInOut' },
              }
            : { duration: 0.2 }
        }
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeDasharray="3 2"
      />
      <motion.circle
        initial={{ cx: scx, cy: scy }}
        animate={playing ? { cx, cy } : { cx: scx, cy: scy }}
        transition={
          playing
            ? { duration, repeat: Infinity, ease: 'easeInOut', times }
            : { duration: 0.2 }
        }
        r={3}
        fill={color}
      />
    </g>
  );
}

function MiniDumbbell({
  cx,
  cy,
  rotate = 0,
  duration,
  times,
  playing,
}: {
  cx: number | number[];
  cy: number | number[];
  rotate?: number | number[];
  duration: number;
  times?: number[];
  playing: boolean;
}) {
  const scx = Array.isArray(cx) ? cx[1] ?? cx[0] : cx;
  const scy = Array.isArray(cy) ? cy[1] ?? cy[0] : cy;
  const srot = Array.isArray(rotate) ? rotate[1] ?? rotate[0] : rotate;

  return (
    <motion.g
      initial={{ x: scx, y: scy, rotate: srot }}
      animate={playing ? { x: cx, y: cy, rotate } : { x: scx, y: scy, rotate: srot }}
      transition={
        playing
          ? { duration, repeat: Infinity, ease: 'easeInOut', times }
          : { duration: 0.2 }
      }
      style={{ transformOrigin: '0px 0px' }}
    >
      <rect
        x={-11}
        y={-2}
        width={22}
        height={4}
        rx={2}
        fill={PALETTE.dumbbellBar}
        stroke={PALETTE.dumbbellStroke}
        strokeWidth={1}
      />
      <rect
        x={-13}
        y={-5.5}
        width={5.5}
        height={11}
        rx={2}
        fill={PALETTE.dumbbellPlate}
        stroke={PALETTE.dumbbellStroke}
        strokeWidth={1}
      />
      <rect
        x={7.5}
        y={-5.5}
        width={5.5}
        height={11}
        rx={2}
        fill={PALETTE.dumbbellPlate}
        stroke={PALETTE.dumbbellStroke}
        strokeWidth={1}
      />
    </motion.g>
  );
}

function GuideArrow({
  d,
  markerId,
  color = PALETTE.guidePrimary,
  playing,
  bothEnds = false,
}: {
  d: string;
  markerId: string;
  color?: string;
  playing: boolean;
  bothEnds?: boolean;
}) {
  return (
    <motion.path
      d={d}
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeDasharray="4 3"
      strokeLinecap="round"
      markerEnd={`url(#${markerId})`}
      markerStart={bothEnds ? `url(#${markerId}-start)` : undefined}
      animate={playing ? { opacity: [0.45, 0.95, 0.45] } : { opacity: 0.75 }}
      transition={playing ? { duration: 2, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
    />
  );
}

function renderScene(
  sceneId: MotionSceneId,
  playing: boolean,
  arrowId: string,
  calmArrowId: string
): React.ReactNode {
  const meta = SCENE_META[sceneId];
  const d = meta.duration;

  switch (sceneId) {
    case 'bodyweight-squat': {
      const times = [0, 0.42, 0.56, 0.94, 1];
      const hipX = [170, 146, 146, 170, 170];
      const hipY = [126, 152, 152, 126, 126];
      const shoulderX = [173, 165, 165, 173, 173];
      const shoulderY = [90, 118, 118, 90, 90];
      const headX = [175, 169, 169, 175, 175];
      const headY = [67, 96, 96, 67, 67];
      const kneeX = [176, 186, 186, 176, 176];
      const kneeY = [156, 154, 154, 156, 156];
      const handX = [180, 212, 212, 180, 180];
      const handY = [126, 118, 118, 126, 126];

      return (
        <g>
          {/* Tail */}
          <motion.path
            initial={{ d: 'M 146 150 Q 126 142 128 126' }}
            animate={
              playing
                ? {
                    d: [
                      'M 164 126 Q 142 118 144 102',
                      'M 142 150 Q 120 144 122 126',
                      'M 142 150 Q 120 144 122 126',
                      'M 164 126 Q 142 118 144 102',
                      'M 164 126 Q 142 118 144 102',
                    ],
                  }
                : { d: 'M 142 150 Q 120 144 122 126' }
            }
            transition={playing ? { duration: d, repeat: Infinity, ease: 'easeInOut', times } : { duration: 0.2 }}
            fill="none"
            stroke={PALETTE.furStroke}
            strokeWidth={6}
            strokeLinecap="round"
          />
          {/* Back leg */}
          <AnimatedSegment x1={hipX} y1={hipY} x2={kneeX} y2={kneeY} width={10} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} times={times} playing={playing} />
          <AnimatedSegment x1={kneeX} y1={kneeY} x2={176} y2={184} width={9} fillColor={PALETTE.fur} outlineColor={PALETTE.furStroke} duration={d} times={times} playing={playing} showEndPaw />
          {/* Torso */}
          <AnimatedSegment x1={hipX} y1={hipY} x2={shoulderX} y2={shoulderY} width={21} fillColor={PALETTE.top} outlineColor={PALETTE.topStroke} duration={d} times={times} playing={playing} />
          {/* Head */}
          <MochiHead x={headX} y={headY} rotate={[0, 8, 8, 0, 0]} variant="side-right" duration={d} times={times} playing={playing} />
          {/* Front Arm */}
          <AnimatedSegment x1={shoulderX} y1={shoulderY} x2={handX} y2={handY} width={8} duration={d} times={times} playing={playing} showEndPaw />
          {/* Guides */}
          <GuideArrow d="M 120 116 L 120 156" markerId={arrowId} playing={playing} bothEnds />
          <GuideArrow d="M 155 152 L 132 152" markerId={calmArrowId} color={PALETTE.guideCalm} playing={playing} />
          <JointHighlight cx={kneeX} cy={kneeY} duration={d} times={times} playing={playing} />
          <JointHighlight cx={hipX} cy={hipY} duration={d} times={times} playing={playing} />
        </g>
      );
    }

    case 'glute-bridge': {
      const times = [0, 0.42, 0.62, 0.95, 1];
      const hipX = [174, 178, 178, 174, 174];
      const hipY = [174, 138, 138, 174, 174];

      return (
        <g>
          {/* Grounded arm */}
          <AnimatedSegment x1={122} y1={174} x2={184} y2={179} width={7} duration={d} times={times} playing={playing} showEndPaw />
          {/* Thighs (hip -> bent knee) */}
          <AnimatedSegment x1={hipX} y1={hipY} x2={228} y2={132} width={10} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} times={times} playing={playing} />
          {/* Shins (knee -> planted foot on mat) */}
          <AnimatedSegment x1={228} y1={132} x2={244} y2={181} width={9} duration={d} times={times} playing={playing} showEndPaw />
          {/* Torso (grounded shoulders -> lifting hips) */}
          <AnimatedSegment x1={120} y1={172} x2={hipX} y2={hipY} width={20} fillColor={PALETTE.top} outlineColor={PALETTE.topStroke} duration={d} times={times} playing={playing} />
          {/* Grounded Head */}
          <MochiHead x={92} y={166} rotate={-10} variant="side-right" duration={d} playing={playing} />
          {/* Guides */}
          <GuideArrow d="M 176 174 L 178 144" markerId={arrowId} playing={playing} bothEnds />
          <JointHighlight cx={hipX} cy={hipY} duration={d} times={times} playing={playing} />
        </g>
      );
    }

    case 'reverse-lunge': {
      const times = [0, 0.42, 0.56, 0.94, 1];
      const hipX = [188, 174, 174, 188, 188];
      const hipY = [124, 146, 146, 124, 124];
      const shoulderX = [190, 178, 178, 190, 190];
      const shoulderY = [88, 110, 110, 88, 88];
      const headX = [191, 179, 179, 191, 191];
      const headY = [65, 88, 88, 65, 65];
      const backKneeX = [184, 148, 148, 184, 184];
      const backKneeY = [154, 170, 170, 154, 154];
      const backFootX = [184, 118, 118, 184, 184];
      const frontKneeX = [194, 214, 214, 194, 194];
      const frontKneeY = [154, 148, 148, 154, 154];

      return (
        <g>
          {/* Back stepping leg */}
          <AnimatedSegment x1={hipX} y1={hipY} x2={backKneeX} y2={backKneeY} width={9.5} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} times={times} playing={playing} />
          <AnimatedSegment x1={backKneeX} y1={backKneeY} x2={backFootX} y2={183} width={8.5} duration={d} times={times} playing={playing} showEndPaw />
          {/* Torso */}
          <AnimatedSegment x1={hipX} y1={hipY} x2={shoulderX} y2={shoulderY} width={20} fillColor={PALETTE.top} outlineColor={PALETTE.topStroke} duration={d} times={times} playing={playing} />
          {/* Front supporting leg */}
          <AnimatedSegment x1={hipX} y1={hipY} x2={frontKneeX} y2={frontKneeY} width={10} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} times={times} playing={playing} />
          <AnimatedSegment x1={frontKneeX} y1={frontKneeY} x2={212} y2={184} width={9} duration={d} times={times} playing={playing} showEndPaw />
          {/* Arm on hip */}
          <AnimatedSegment x1={shoulderX} y1={shoulderY} x2={hipX} y2={hipY} width={7.5} duration={d} times={times} playing={playing} showEndPaw />
          <MochiHead x={headX} y={headY} variant="side-right" duration={d} times={times} playing={playing} />
          {/* Guides */}
          <GuideArrow d="M 164 176 L 122 176" markerId={arrowId} playing={playing} />
          <GuideArrow d="M 238 118 L 238 148" markerId={calmArrowId} color={PALETTE.guideCalm} playing={playing} bothEnds />
          <JointHighlight cx={frontKneeX} cy={frontKneeY} duration={d} times={times} playing={playing} />
        </g>
      );
    }

    case 'calf-raise': {
      const times = [0, 0.38, 0.58, 0.94, 1];
      const liftY = [0, -16, -16, 0, 0];
      const heelY = [184, 168, 168, 184, 184];

      return (
        <g>
          {/* Tail */}
          <motion.path
            initial={{ d: 'M 168 112 Q 144 106 146 90' }}
            animate={
              playing
                ? {
                    d: [
                      'M 168 128 Q 144 122 146 106',
                      'M 168 112 Q 144 106 146 90',
                      'M 168 112 Q 144 106 146 90',
                      'M 168 128 Q 144 122 146 106',
                      'M 168 128 Q 144 122 146 106',
                    ],
                  }
                : { d: 'M 168 112 Q 144 106 146 90' }
            }
            transition={playing ? { duration: d, repeat: Infinity, ease: 'easeInOut', times } : { duration: 0.2 }}
            fill="none"
            stroke={PALETTE.furStroke}
            strokeWidth={6}
            strokeLinecap="round"
          />
          {/* Thigh */}
          <AnimatedSegment x1={178} y1={liftY.map((v) => 126 + v)} x2={180} y2={liftY.map((v) => 154 + v)} width={10} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} times={times} playing={playing} />
          {/* Shin -> lifting heel */}
          <AnimatedSegment x1={180} y1={liftY.map((v) => 154 + v)} x2={180} y2={heelY} width={9} duration={d} times={times} playing={playing} />
          {/* Foot bridge: lifting heel -> planted toe ball */}
          <AnimatedSegment x1={180} y1={heelY} x2={196} y2={185} width={7} duration={d} times={times} playing={playing} />
          {/* Torso */}
          <AnimatedSegment x1={178} y1={liftY.map((v) => 126 + v)} x2={178} y2={liftY.map((v) => 90 + v)} width={21} fillColor={PALETTE.top} outlineColor={PALETTE.topStroke} duration={d} times={times} playing={playing} />
          {/* Arm */}
          <AnimatedSegment x1={178} y1={liftY.map((v) => 92 + v)} x2={176} y2={liftY.map((v) => 126 + v)} width={7.5} duration={d} times={times} playing={playing} showEndPaw />
          <MochiHead x={179} y={liftY.map((v) => 67 + v)} variant="side-right" duration={d} times={times} playing={playing} />
          {/* Guides */}
          <GuideArrow d="M 152 184 L 152 162" markerId={arrowId} playing={playing} bothEnds />
          <JointHighlight cx={178} cy={liftY.map((v) => 166 + v)} duration={d} times={times} playing={playing} />
        </g>
      );
    }

    case 'light-shoulder-press': {
      const times = [0, 0.42, 0.56, 0.94, 1];
      const elbowLX = [142, 152, 152, 142, 142];
      const elbowLY = [110, 82, 82, 110, 110];
      const handLX = [140, 154, 154, 140, 140];
      const handLY = [88, 52, 52, 88, 88];
      const elbowRX = [218, 208, 208, 218, 218];
      const elbowRY = [110, 82, 82, 110, 110];
      const handRX = [220, 206, 206, 220, 220];
      const handRY = [88, 52, 52, 88, 88];

      return (
        <g>
          {/* Legs */}
          <AnimatedSegment x1={170} y1={136} x2={166} y2={184} width={9.5} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} playing={playing} showEndPaw />
          <AnimatedSegment x1={190} y1={136} x2={194} y2={184} width={9.5} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} playing={playing} showEndPaw />
          {/* Torso */}
          <AnimatedSegment x1={180} y1={134} x2={180} y2={98} width={28} fillColor={PALETTE.top} outlineColor={PALETTE.topStroke} duration={d} playing={playing} />
          {/* Arms + Dumbbells */}
          <AnimatedSegment x1={164} y1={102} x2={elbowLX} y2={elbowLY} width={8} duration={d} times={times} playing={playing} />
          <AnimatedSegment x1={elbowLX} y1={elbowLY} x2={handLX} y2={handLY} width={7.5} duration={d} times={times} playing={playing} showEndPaw />
          <AnimatedSegment x1={196} y1={102} x2={elbowRX} y2={elbowRY} width={8} duration={d} times={times} playing={playing} />
          <AnimatedSegment x1={elbowRX} y1={elbowRY} x2={handRX} y2={handRY} width={7.5} duration={d} times={times} playing={playing} showEndPaw />
          <MiniDumbbell cx={handLX} cy={handLY} duration={d} times={times} playing={playing} />
          <MiniDumbbell cx={handRX} cy={handRY} duration={d} times={times} playing={playing} />
          <MochiHead x={180} y={76} variant="front" duration={d} playing={playing} />
          {/* Guides */}
          <GuideArrow d="M 122 92 L 122 50" markerId={arrowId} playing={playing} bothEnds />
          <GuideArrow d="M 238 92 L 238 50" markerId={arrowId} playing={playing} bothEnds />
          <JointHighlight cx={164} cy={102} duration={d} playing={playing} />
          <JointHighlight cx={196} cy={102} duration={d} playing={playing} />
        </g>
      );
    }

    case 'wall-pushup': {
      const times = [0, 0.45, 0.56, 0.94, 1];
      const hipX = [160, 174, 174, 160, 160];
      const hipY = [142, 148, 148, 142, 142];
      const shoulderX = [186, 212, 212, 186, 186];
      const shoulderY = [108, 118, 118, 108, 108];
      const headX = [196, 224, 224, 196, 196];
      const headY = [88, 98, 98, 88, 88];
      const elbowX = [220, 232, 232, 220, 220];
      const elbowY = [110, 126, 126, 110, 110];

      return (
        <g>
          {/* Wall on right */}
          <rect
            x={258}
            y={42}
            width={24}
            height={146}
            rx={4}
            fill={PALETTE.wallFill}
            stroke={PALETTE.wallStroke}
            strokeWidth={1.6}
          />
          <line x1={264} y1={72} x2={278} y2={72} stroke={PALETTE.wallStroke} strokeWidth={1.2} opacity={0.6} />
          <line x1={264} y1={112} x2={278} y2={112} stroke={PALETTE.wallStroke} strokeWidth={1.2} opacity={0.6} />
          <line x1={264} y1={152} x2={278} y2={152} stroke={PALETTE.wallStroke} strokeWidth={1.2} opacity={0.6} />

          {/* Legs */}
          <AnimatedSegment x1={134} y1={184} x2={hipX} y2={hipY} width={10} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} times={times} playing={playing} />
          {/* Torso */}
          <AnimatedSegment x1={hipX} y1={hipY} x2={shoulderX} y2={shoulderY} width={20} fillColor={PALETTE.top} outlineColor={PALETTE.topStroke} duration={d} times={times} playing={playing} />
          {/* Arms anchored to wall */}
          <AnimatedSegment x1={shoulderX} y1={shoulderY} x2={elbowX} y2={elbowY} width={8} duration={d} times={times} playing={playing} />
          <AnimatedSegment x1={elbowX} y1={elbowY} x2={256} y2={110} width={7.5} duration={d} times={times} playing={playing} showEndPaw />
          <MochiHead x={headX} y={headY} rotate={[14, 24, 24, 14, 14]} variant="side-right" duration={d} times={times} playing={playing} />
          {/* Guides */}
          <GuideArrow d="M 156 96 L 188 106" markerId={arrowId} playing={playing} bothEnds />
          <JointHighlight cx={elbowX} cy={elbowY} duration={d} times={times} playing={playing} />
        </g>
      );
    }

    case 'bicep-curl-light': {
      const times = [0, 0.44, 0.56, 0.94, 1];
      const handLX = [142, 148, 148, 142, 142];
      const handLY = [156, 102, 102, 156, 156];
      const handRX = [218, 212, 212, 218, 218];
      const handRY = [156, 102, 102, 156, 156];

      return (
        <g>
          {/* Legs */}
          <AnimatedSegment x1={170} y1={136} x2={166} y2={184} width={9.5} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} playing={playing} showEndPaw />
          <AnimatedSegment x1={190} y1={136} x2={194} y2={184} width={9.5} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} playing={playing} showEndPaw />
          {/* Torso */}
          <AnimatedSegment x1={180} y1={134} x2={180} y2={98} width={28} fillColor={PALETTE.top} outlineColor={PALETTE.topStroke} duration={d} playing={playing} />
          {/* Upper arms fixed to sides */}
          <AnimatedSegment x1={164} y1={102} x2={148} y2={130} width={8} duration={d} playing={playing} />
          <AnimatedSegment x1={196} y1={102} x2={212} y2={130} width={8} duration={d} playing={playing} />
          {/* Curling forearms */}
          <AnimatedSegment x1={148} y1={130} x2={handLX} y2={handLY} width={7.5} duration={d} times={times} playing={playing} showEndPaw />
          <AnimatedSegment x1={212} y1={130} x2={handRX} y2={handRY} width={7.5} duration={d} times={times} playing={playing} showEndPaw />
          <MiniDumbbell cx={handLX} cy={handLY} duration={d} times={times} playing={playing} />
          <MiniDumbbell cx={handRX} cy={handRY} duration={d} times={times} playing={playing} />
          <MochiHead x={180} y={76} variant="front" duration={d} playing={playing} />
          {/* Guides */}
          <GuideArrow d="M 122 152 Q 114 128 128 104" markerId={arrowId} playing={playing} bothEnds />
          <GuideArrow d="M 238 152 Q 246 128 232 104" markerId={arrowId} playing={playing} bothEnds />
          <JointHighlight cx={148} cy={130} duration={d} playing={playing} />
          <JointHighlight cx={212} cy={130} duration={d} playing={playing} />
        </g>
      );
    }

    case 'tricep-kickback-light': {
      const times = [0, 0.42, 0.58, 0.94, 1];
      const handX = [174, 126, 126, 174, 174];
      const handY = [148, 114, 114, 148, 148];

      return (
        <g>
          {/* Legs slightly bent */}
          <AnimatedSegment x1={154} y1={134} x2={172} y2={158} width={10} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} playing={playing} />
          <AnimatedSegment x1={172} y1={158} x2={166} y2={184} width={9} duration={d} playing={playing} showEndPaw />
          {/* Hinged Torso */}
          <AnimatedSegment x1={154} y1={134} x2={192} y2={104} width={21} fillColor={PALETTE.top} outlineColor={PALETTE.topStroke} duration={d} playing={playing} />
          {/* Upper Arm tucked parallel */}
          <AnimatedSegment x1={190} y1={106} x2={168} y2={116} width={8} duration={d} playing={playing} />
          {/* Forearm kicking back */}
          <AnimatedSegment x1={168} y1={116} x2={handX} y2={handY} width={7.5} duration={d} times={times} playing={playing} showEndPaw />
          <MiniDumbbell cx={handX} cy={handY} rotate={[90, 12, 12, 90, 90]} duration={d} times={times} playing={playing} />
          <MochiHead x={206} y={86} rotate={18} variant="side-right" duration={d} playing={playing} />
          {/* Guides */}
          <GuideArrow d="M 164 156 Q 134 150 120 124" markerId={arrowId} playing={playing} bothEnds />
          <JointHighlight cx={168} cy={116} duration={d} playing={playing} />
        </g>
      );
    }

    case 'cat-cow': {
      const times = [0, 0.44, 0.88, 1];
      const spineD = [
        'M 134 138 Q 178 138 220 138',
        'M 134 136 Q 178 156 220 134',
        'M 134 136 Q 178 110 220 136',
        'M 134 138 Q 178 138 220 138',
      ];
      const tailD = [
        'M 134 138 Q 112 126 112 110',
        'M 134 136 Q 112 114 118 98',
        'M 134 136 Q 114 148 118 164',
        'M 134 138 Q 112 126 112 110',
      ];
      const headX = [238, 240, 232, 238];
      const headY = [124, 114, 136, 124];
      const headRot = [0, -14, 20, 0];

      return (
        <g>
          {/* Tail */}
          <motion.path
            initial={{ d: tailD[2] }}
            animate={playing ? { d: tailD } : { d: tailD[2] }}
            transition={playing ? { duration: d, repeat: Infinity, ease: 'easeInOut', times } : { duration: 0.2 }}
            fill="none"
            stroke={PALETTE.furStroke}
            strokeWidth={6}
            strokeLinecap="round"
          />
          {/* Thigh + Shin grounded */}
          <AnimatedSegment x1={134} y1={138} x2={134} y2={180} width={10} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} playing={playing} />
          <AnimatedSegment x1={134} y1={180} x2={110} y2={181} width={8} duration={d} playing={playing} showEndPaw />
          {/* Supporting Arms */}
          <AnimatedSegment x1={220} y1={136} x2={220} y2={180} width={8.5} duration={d} playing={playing} showEndPaw />
          {/* Arched / Dipped Torso */}
          <motion.path
            initial={{ d: spineD[2] }}
            animate={playing ? { d: spineD } : { d: spineD[2] }}
            transition={playing ? { duration: d, repeat: Infinity, ease: 'easeInOut', times } : { duration: 0.2 }}
            fill="none"
            stroke={PALETTE.topStroke}
            strokeWidth={22}
            strokeLinecap="round"
          />
          <motion.path
            initial={{ d: spineD[2] }}
            animate={playing ? { d: spineD } : { d: spineD[2] }}
            transition={playing ? { duration: d, repeat: Infinity, ease: 'easeInOut', times } : { duration: 0.2 }}
            fill="none"
            stroke={PALETTE.top}
            strokeWidth={19}
            strokeLinecap="round"
          />
          <MochiHead x={headX} y={headY} rotate={headRot} variant="side-right" happyEyes duration={d} times={times} playing={playing} />
          {/* Guides */}
          <GuideArrow d="M 178 158 L 178 104" markerId={arrowId} playing={playing} bothEnds />
        </g>
      );
    }

    case 'slow-crunch': {
      const times = [0, 0.42, 0.56, 0.94, 1];
      const shoulderX = [118, 134, 134, 118, 118];
      const shoulderY = [173, 150, 150, 173, 173];
      const headX = [90, 114, 114, 90, 90];
      const headY = [166, 134, 134, 166, 166];
      const elbowX = [108, 132, 132, 108, 108];
      const elbowY = [156, 128, 128, 156, 156];

      return (
        <g>
          {/* Bent Legs grounded */}
          <AnimatedSegment x1={174} y1={175} x2={224} y2={134} width={10} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} playing={playing} />
          <AnimatedSegment x1={224} y1={134} x2={244} y2={181} width={9} duration={d} playing={playing} showEndPaw />
          {/* Lower back grounded -> curling shoulders */}
          <AnimatedSegment x1={174} y1={174} x2={shoulderX} y2={shoulderY} width={20} fillColor={PALETTE.top} outlineColor={PALETTE.topStroke} duration={d} times={times} playing={playing} />
          <MochiHead x={headX} y={headY} rotate={[0, 18, 18, 0, 0]} variant="side-right" duration={d} times={times} playing={playing} />
          {/* Hands lightly behind head */}
          <AnimatedSegment x1={shoulderX} y1={shoulderY} x2={elbowX} y2={elbowY} width={7} duration={d} times={times} playing={playing} />
          <AnimatedSegment x1={elbowX} y1={elbowY} x2={headX} y2={headY.map((v) => v + 2)} width={6.5} duration={d} times={times} playing={playing} showEndPaw pawRadius={3.8} />
          {/* Guides */}
          <GuideArrow d="M 88 148 Q 102 122 124 114" markerId={arrowId} playing={playing} bothEnds />
          <JointHighlight cx={162} cy={168} duration={d} playing={playing} />
        </g>
      );
    }

    case 'bird-dog': {
      const times = [0, 0.42, 0.62, 0.94, 1];
      const handX = [218, 282, 282, 218, 218];
      const handY = [180, 128, 128, 180, 180];
      const kneeX = [138, 108, 108, 138, 138];
      const kneeY = [180, 134, 134, 180, 180];
      const footX = [114, 72, 72, 114, 114];
      const footY = [181, 134, 134, 181, 181];

      return (
        <g>
          {/* Supporting grounded leg (back) */}
          <AnimatedSegment x1={138} y1={136} x2={138} y2={180} width={9.5} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} playing={playing} />
          <AnimatedSegment x1={138} y1={180} x2={116} y2={181} width={8} duration={d} playing={playing} showEndPaw />
          {/* Supporting grounded arm */}
          <AnimatedSegment x1={218} y1={136} x2={218} y2={180} width={8.5} duration={d} playing={playing} showEndPaw />
          {/* Extending opposite leg */}
          <AnimatedSegment x1={138} y1={136} x2={kneeX} y2={kneeY} width={9.5} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} times={times} playing={playing} />
          <AnimatedSegment x1={kneeX} y1={kneeY} x2={footX} y2={footY} width={8} duration={d} times={times} playing={playing} showEndPaw />
          {/* Stable Torso */}
          <AnimatedSegment x1={138} y1={136} x2={218} y2={136} width={20} fillColor={PALETTE.top} outlineColor={PALETTE.topStroke} duration={d} playing={playing} />
          {/* Extending opposite arm */}
          <AnimatedSegment x1={218} y1={134} x2={handX} y2={handY} width={8} duration={d} times={times} playing={playing} showEndPaw />
          <MochiHead x={238} y={122} variant="side-right" duration={d} playing={playing} />
          {/* Guides */}
          <GuideArrow d="M 244 114 L 292 114" markerId={arrowId} playing={playing} />
          <GuideArrow d="M 112 118 L 64 118" markerId={arrowId} playing={playing} />
          <JointHighlight cx={176} cy={136} duration={d} playing={playing} color={PALETTE.guideCalm} />
        </g>
      );
    }

    case 'dead-bug': {
      const times = [0, 0.42, 0.56, 0.94, 1];
      const activeHandX = [124, 68, 68, 124, 124];
      const activeHandY = [116, 158, 158, 116, 116];
      const activeKneeX = [184, 224, 224, 184, 184];
      const activeKneeY = [134, 154, 154, 134, 134];
      const activeFootX = [222, 266, 266, 222, 222];
      const activeFootY = [134, 162, 162, 134, 134];

      return (
        <g>
          {/* Steady background arm & knee at 90 deg */}
          <AnimatedSegment x1={124} y1={172} x2={124} y2={122} width={7} fillColor="#F5ECEE" duration={d} playing={playing} showEndPaw />
          <AnimatedSegment x1={182} y1={174} x2={182} y2={136} width={9} fillColor={PALETTE.shortsStroke} outlineColor={PALETTE.shortsStroke} duration={d} playing={playing} />
          <AnimatedSegment x1={182} y1={136} x2={216} y2={136} width={8} fillColor="#F5ECEE" duration={d} playing={playing} showEndPaw />
          {/* Torso pressed to mat */}
          <AnimatedSegment x1={120} y1={173} x2={182} y2={174} width={20} fillColor={PALETTE.top} outlineColor={PALETTE.topStroke} duration={d} playing={playing} />
          {/* Extending opposite leg */}
          <AnimatedSegment x1={182} y1={174} x2={activeKneeX} y2={activeKneeY} width={9.5} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} times={times} playing={playing} />
          <AnimatedSegment x1={activeKneeX} y1={activeKneeY} x2={activeFootX} y2={activeFootY} width={8.5} duration={d} times={times} playing={playing} showEndPaw />
          {/* Extending opposite arm */}
          <AnimatedSegment x1={124} y1={170} x2={activeHandX} y2={activeHandY} width={7.5} duration={d} times={times} playing={playing} showEndPaw />
          <MochiHead x={94} y={166} rotate={-8} variant="side-right" duration={d} playing={playing} />
          {/* Guides */}
          <GuideArrow d="M 114 114 Q 88 122 68 144" markerId={arrowId} playing={playing} />
          <GuideArrow d="M 226 124 L 274 148" markerId={arrowId} playing={playing} />
          <JointHighlight cx={154} cy={176} duration={d} playing={playing} color={PALETTE.guideCalm} />
        </g>
      );
    }

    case 'warmup-joints': {
      const times = [0, 0.25, 0.5, 0.75, 1];
      const leftKneeY = [160, 140, 160, 158, 160];
      const leftFootY = [184, 164, 184, 184, 184];
      const rightKneeY = [160, 158, 160, 140, 160];
      const rightFootY = [184, 184, 184, 164, 184];
      const handLX = [140, 134, 146, 150, 140];
      const handLY = [120, 102, 96, 114, 120];
      const handRX = [220, 226, 214, 210, 220];
      const handRY = [120, 102, 96, 114, 120];

      return (
        <g>
          {/* Legs gentle march */}
          <AnimatedSegment x1={170} y1={134} x2={166} y2={leftKneeY} width={9.5} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} times={times} playing={playing} />
          <AnimatedSegment x1={166} y1={leftKneeY} x2={166} y2={leftFootY} width={8.5} duration={d} times={times} playing={playing} showEndPaw />
          <AnimatedSegment x1={190} y1={134} x2={194} y2={rightKneeY} width={9.5} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} times={times} playing={playing} />
          <AnimatedSegment x1={194} y1={rightKneeY} x2={194} y2={rightFootY} width={8.5} duration={d} times={times} playing={playing} showEndPaw />
          {/* Torso */}
          <AnimatedSegment x1={180} y1={134} x2={180} y2={98} width={28} fillColor={PALETTE.top} outlineColor={PALETTE.topStroke} duration={d} playing={playing} />
          {/* Rolling shoulders & arms */}
          <AnimatedSegment x1={164} y1={102} x2={handLX} y2={handLY} width={8} duration={d} times={times} playing={playing} showEndPaw />
          <AnimatedSegment x1={196} y1={102} x2={handRX} y2={handRY} width={8} duration={d} times={times} playing={playing} showEndPaw />
          <MochiHead x={180} y={76} rotate={[0, -5, 0, 5, 0]} variant="front" happyEyes duration={d} times={times} playing={playing} />
          {/* Circular shoulder guides */}
          <GuideArrow d="M 134 96 A 14 14 0 1 1 132 114" markerId={arrowId} playing={playing} />
          <GuideArrow d="M 226 96 A 14 14 0 1 0 228 114" markerId={arrowId} playing={playing} />
          <JointHighlight cx={164} cy={102} duration={d} playing={playing} />
          <JointHighlight cx={196} cy={102} duration={d} playing={playing} />
        </g>
      );
    }

    case 'hamstring-stretch': {
      const times = [0, 0.45, 0.75, 1];
      const shoulderX = [132, 166, 166, 132];
      const shoulderY = [136, 146, 146, 136];
      const headX = [134, 182, 182, 134];
      const headY = [114, 128, 128, 114];
      const handX = [164, 224, 224, 164];
      const handY = [160, 168, 168, 160];

      return (
        <g>
          {/* Bent inner leg resting */}
          <AnimatedSegment x1={130} y1={174} x2={156} y2={179} width={8} fillColor={PALETTE.shortsStroke} outlineColor={PALETTE.shortsStroke} duration={d} playing={playing} />
          {/* Extended front leg */}
          <AnimatedSegment x1={130} y1={174} x2={244} y2={178} width={10} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} playing={playing} />
          {/* Flexed foot pointing up */}
          <AnimatedSegment x1={244} y1={178} x2={248} y2={166} width={7} duration={d} playing={playing} />
          {/* Hinged Torso */}
          <AnimatedSegment x1={130} y1={174} x2={shoulderX} y2={shoulderY} width={20} fillColor={PALETTE.top} outlineColor={PALETTE.topStroke} duration={d} times={times} playing={playing} />
          {/* Reaching arms */}
          <AnimatedSegment x1={shoulderX} y1={shoulderY} x2={handX} y2={handY} width={7.5} duration={d} times={times} playing={playing} showEndPaw />
          <MochiHead x={headX} y={headY} rotate={[0, 22, 22, 0]} variant="side-right" happyEyes duration={d} times={times} playing={playing} />
          {/* Guides */}
          <GuideArrow d="M 186 150 L 236 158" markerId={calmArrowId} color={PALETTE.guideCalm} playing={playing} />
          <JointHighlight cx={194} cy={176} duration={d} playing={playing} color={PALETTE.guideCalm} />
        </g>
      );
    }

    case 'child-pose': {
      const times = [0, 0.48, 1];
      const backD = [
        'M 108 158 Q 146 146 184 166',
        'M 108 156 Q 146 138 184 164',
        'M 108 158 Q 146 146 184 166',
      ];
      const handX = [254, 264, 254];

      return (
        <g>
          {/* Tail tucked softly */}
          <path
            d="M 104 160 Q 86 164 88 176"
            fill="none"
            stroke={PALETTE.furStroke}
            strokeWidth={6}
            strokeLinecap="round"
          />
          {/* Folded knees & shins on mat */}
          <AnimatedSegment x1={108} y1={158} x2={152} y2={178} width={10} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} playing={playing} />
          <AnimatedSegment x1={152} y1={178} x2={96} y2={180} width={8.5} duration={d} playing={playing} showEndPaw />
          {/* Curved relaxed back */}
          <motion.path
            initial={{ d: backD[0] }}
            animate={playing ? { d: backD } : { d: backD[0] }}
            transition={playing ? { duration: d, repeat: Infinity, ease: 'easeInOut', times } : { duration: 0.2 }}
            fill="none"
            stroke={PALETTE.topStroke}
            strokeWidth={22}
            strokeLinecap="round"
          />
          <motion.path
            initial={{ d: backD[0] }}
            animate={playing ? { d: backD } : { d: backD[0] }}
            transition={playing ? { duration: d, repeat: Infinity, ease: 'easeInOut', times } : { duration: 0.2 }}
            fill="none"
            stroke={PALETTE.top}
            strokeWidth={19}
            strokeLinecap="round"
          />
          {/* Arms stretched forward */}
          <AnimatedSegment x1={182} y1={168} x2={handX} y2={179} width={7.5} duration={d} times={times} playing={playing} showEndPaw />
          <MochiHead x={198} y={[166, 164, 166]} rotate={36} variant="side-right" happyEyes duration={d} times={times} playing={playing} />
          {/* Gentle breathing arc */}
          <GuideArrow d="M 134 128 Q 152 116 170 128" markerId={calmArrowId} color={PALETTE.guideCalm} playing={playing} />
          <GuideArrow d="M 224 166 L 268 166" markerId={arrowId} playing={playing} />
        </g>
      );
    }

    case 'hip-opener': {
      const times = [0, 0.45, 1];
      const kneeLX = [132, 124, 132];
      const kneeLY = [152, 168, 152];
      const kneeRX = [228, 236, 228];
      const kneeRY = [152, 168, 152];

      return (
        <g>
          {/* Seated thighs opening like butterfly wings */}
          <AnimatedSegment x1={168} y1={166} x2={kneeLX} y2={kneeLY} width={10} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} times={times} playing={playing} />
          <AnimatedSegment x1={192} y1={166} x2={kneeRX} y2={kneeRY} width={10} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} times={times} playing={playing} />
          {/* Shins meeting at center feet */}
          <AnimatedSegment x1={kneeLX} y1={kneeLY} x2={174} y2={180} width={8.5} duration={d} times={times} playing={playing} />
          <AnimatedSegment x1={kneeRX} y1={kneeRY} x2={186} y2={180} width={8.5} duration={d} times={times} playing={playing} />
          {/* Feet soles together */}
          <ellipse cx={180} cy={180} rx={10} ry={5} fill={PALETTE.fur} stroke={PALETTE.furStroke} strokeWidth={1.4} />
          {/* Upright torso */}
          <AnimatedSegment x1={180} y1={164} x2={180} y2={124} width={28} fillColor={PALETTE.top} outlineColor={PALETTE.topStroke} duration={d} playing={playing} />
          {/* Arms holding ankles */}
          <AnimatedSegment x1={166} y1={128} x2={172} y2={174} width={7} duration={d} playing={playing} showEndPaw />
          <AnimatedSegment x1={194} y1={128} x2={188} y2={174} width={7} duration={d} playing={playing} showEndPaw />
          <MochiHead x={180} y={102} variant="front" happyEyes duration={d} playing={playing} />
          {/* Butterfly guides */}
          <GuideArrow d="M 118 144 Q 108 158 118 172" markerId={calmArrowId} color={PALETTE.guideCalm} playing={playing} bothEnds />
          <GuideArrow d="M 242 144 Q 252 158 242 172" markerId={calmArrowId} color={PALETTE.guideCalm} playing={playing} bothEnds />
        </g>
      );
    }

    case 'shoulder-chest-stretch': {
      const times = [0, 0.45, 0.75, 1];
      const shoulderLX = [164, 158, 158, 164];
      const shoulderRX = [196, 202, 202, 196];
      const handBackLX = [166, 174, 174, 166];
      const handBackRX = [194, 186, 186, 194];
      const handY = [132, 126, 126, 132];

      return (
        <g>
          {/* Legs */}
          <AnimatedSegment x1={170} y1={136} x2={166} y2={184} width={9.5} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} playing={playing} showEndPaw />
          <AnimatedSegment x1={190} y1={136} x2={194} y2={184} width={9.5} fillColor={PALETTE.shorts} outlineColor={PALETTE.shortsStroke} duration={d} playing={playing} showEndPaw />
          {/* Arms clasped behind torso */}
          <AnimatedSegment x1={shoulderLX} y1={104} x2={handBackLX} y2={handY} width={7.5} fillColor="#EAE0E2" duration={d} times={times} playing={playing} />
          <AnimatedSegment x1={shoulderRX} y1={104} x2={handBackRX} y2={handY} width={7.5} fillColor="#EAE0E2" duration={d} times={times} playing={playing} />
          {/* Torso */}
          <AnimatedSegment x1={180} y1={134} x2={180} y2={98} width={28} fillColor={PALETTE.top} outlineColor={PALETTE.topStroke} duration={d} playing={playing} />
          {/* Chest opening halo */}
          <motion.ellipse
            cx={180}
            cy={106}
            initial={{ rx: 12, ry: 7, opacity: 0.35 }}
            animate={
              playing
                ? { rx: [10, 20, 20, 10], ry: [6, 11, 11, 6], opacity: [0.2, 0.6, 0.6, 0.2] }
                : { rx: 16, ry: 9, opacity: 0.45 }
            }
            transition={playing ? { duration: d, repeat: Infinity, ease: 'easeInOut', times } : { duration: 0.2 }}
            fill={PALETTE.sakuraLight}
          />
          <MochiHead x={180} y={76} rotate={[0, -3, -3, 0]} variant="front" happyEyes duration={d} times={times} playing={playing} />
          {/* Outward chest opening arrows */}
          <GuideArrow d="M 164 98 Q 140 94 128 106" markerId={arrowId} playing={playing} />
          <GuideArrow d="M 196 98 Q 220 94 232 106" markerId={arrowId} playing={playing} />
          <JointHighlight cx={shoulderLX} cy={102} duration={d} times={times} playing={playing} color={PALETTE.guideCalm} />
          <JointHighlight cx={shoulderRX} cy={102} duration={d} times={times} playing={playing} color={PALETTE.guideCalm} />
        </g>
      );
    }
  }
}

export function ExerciseMotionDemo({
  exercise,
  isPaused = false,
  compact = false,
}: ExerciseMotionDemoProps) {
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [userPaused, setUserPaused] = useState(false);
  const [phaseProgress, setPhaseProgress] = useState(0);

  const uid = useId().replace(/:/g, '');
  const arrowId = `sakura-arrow-${uid}`;
  const calmArrowId = `calm-arrow-${uid}`;

  const { sceneId, isFallback } = useMemo(() => resolveMotionScene(exercise), [exercise]);
  const sceneMeta = SCENE_META[sceneId];

  // Reset local user pause when switching to a different exercise
  useEffect(() => {
    setUserPaused(false);
    setPhaseProgress(0);
  }, [exercise.id]);

  const effectivePaused = shouldReduceMotion || isPaused || userPaused;
  const isPlaying = !effectivePaused;

  useEffect(() => {
    if (!isPlaying) return;
    const durationMs = sceneMeta.duration * 1000;
    const startTime = performance.now();
    setPhaseProgress(0);

    const intervalId = window.setInterval(() => {
      const elapsed = performance.now() - startTime;
      setPhaseProgress((elapsed % durationMs) / durationMs);
    }, 100);

    return () => window.clearInterval(intervalId);
  }, [isPlaying, sceneMeta.duration, sceneId]);

  const activePhase = getPhaseAtProgress(sceneMeta.phases, phaseProgress);

  const badgeStyles = useMemo(() => {
    if (shouldReduceMotion) {
      return {
        bg: 'bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-high/90 text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant',
        dot: 'bg-light-tertiary dark:bg-dark-tertiary',
        text: sceneMeta.staticLabel,
      };
    }
    if (effectivePaused) {
      return {
        bg: 'bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-high/90 text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant',
        dot: 'bg-light-outline dark:bg-dark-outline',
        text: `Tạm dừng • ${sceneMeta.staticLabel}`,
      };
    }
    if (activePhase.breath === 'exhale') {
      return {
        bg: 'bg-sakura-mist/95 dark:bg-dark-surface-container-highest/95 text-light-primary dark:text-dark-primary border-sakura-petal/70 dark:border-dark-outline-variant',
        dot: 'bg-light-primary dark:bg-dark-primary',
        text: activePhase.label,
      };
    }
    if (activePhase.breath === 'inhale') {
      return {
        bg: 'bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-high/95 text-light-tertiary dark:text-dark-tertiary border-light-outline-variant dark:border-dark-outline-variant',
        dot: 'bg-light-tertiary dark:bg-dark-tertiary',
        text: activePhase.label,
      };
    }
    return {
      bg: 'bg-sakura-blush/90 dark:bg-dark-surface-container-high/95 text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant',
      dot: 'bg-sakura-petal',
      text: activePhase.label,
    };
  }, [shouldReduceMotion, effectivePaused, activePhase, sceneMeta.staticLabel]);

  return (
    <div
      className="w-full rounded-xl overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container relative flex flex-col select-none"
      aria-label={`Minh họa động tác ${exercise.name}`}
    >
      {/* Top Overlay: Live Breathing/Tempo Phase Badge & Play/Pause Toggle */}
      <div className="absolute top-2.5 inset-x-2.5 z-10 flex items-center justify-between gap-2 pointer-events-none">
        <div
          className={`pointer-events-auto inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 backdrop-blur-sm shadow-xs max-w-[78%] transition-colors duration-state-change ${badgeStyles.bg}`}
          aria-live="polite"
        >
          <span className={`w-2 h-2 rounded-full shrink-0 ${badgeStyles.dot}`} aria-hidden="true" />
          <span className="font-label text-label-sm sm:text-label-md truncate">
            {badgeStyles.text}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setUserPaused((prev) => !prev)}
          disabled={shouldReduceMotion}
          aria-label={effectivePaused ? 'Phát minh họa động tác' : 'Tạm dừng minh họa động tác'}
          aria-pressed={effectivePaused}
          title={
            shouldReduceMotion
              ? 'Đang bật chế độ giảm chuyển động'
              : effectivePaused
                ? 'Phát tiếp'
                : 'Tạm dừng'
          }
          className="pointer-events-auto inline-flex items-center justify-center gap-1 min-h-[34px] min-w-[34px] px-2.5 rounded-full bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-high/90 text-light-primary dark:text-dark-primary border border-light-outline-variant dark:border-dark-outline-variant backdrop-blur-sm transition-colors duration-state-change hover:bg-sakura-mist dark:hover:bg-dark-surface-container-highest active:scale-95 disabled:opacity-50"
        >
          <MaterialIcon name={effectivePaused ? 'play_arrow' : 'pause'} className="text-body-lg" />
          {!compact && (
            <span className="hidden sm:inline font-label text-label-sm whitespace-nowrap">
              {effectivePaused ? 'Phát' : 'Dừng'}
            </span>
          )}
        </button>
      </div>

      {/* Animated Mochi Cat SVG Stage */}
      <div
        className={`w-full flex items-center justify-center bg-gradient-to-b from-sakura-mist/70 via-light-surface-container-low to-sakura-blush/35 dark:from-dark-surface-container-high/50 dark:via-dark-surface-container dark:to-dark-surface-container-low ${
          compact ? 'h-40 sm:h-44' : 'h-48 lg:h-60'
        }`}
      >
        <svg
          key={`${sceneId}-${isPlaying ? 'play' : 'pause'}`}
          viewBox="0 0 360 220"
          className="w-full h-full max-w-[400px]"
          role="img"
          aria-label={`Mèo Mochi minh họa động tác ${exercise.name}`}
        >
          <defs>
            <marker
              id={arrowId}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto-start-reverse"
            >
              <path d="M 1 1 L 9 5 L 1 9 z" fill={PALETTE.guidePrimary} />
            </marker>
            <marker
              id={`${arrowId}-start`}
              viewBox="0 0 10 10"
              refX="3"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto"
            >
              <path d="M 9 1 L 1 5 L 9 9 z" fill={PALETTE.guidePrimary} />
            </marker>
            <marker
              id={calmArrowId}
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto-start-reverse"
            >
              <path d="M 1 1 L 9 5 L 1 9 z" fill={PALETTE.guideCalm} />
            </marker>
            <marker
              id={`${calmArrowId}-start`}
              viewBox="0 0 10 10"
              refX="3"
              refY="5"
              markerWidth="5.5"
              markerHeight="5.5"
              orient="auto"
            >
              <path d="M 9 1 L 1 5 L 9 9 z" fill={PALETTE.guideCalm} />
            </marker>
          </defs>

          {/* Soft Studio Halo */}
          <circle
            cx={180}
            cy={118}
            r={72}
            className="fill-sakura-mist/90 dark:fill-dark-surface-container-high/70"
          />

          {/* Floating Sakura Petals */}
          <motion.ellipse
            cx={56}
            cy={64}
            rx={5}
            ry={2.8}
            fill={PALETTE.innerEar}
            opacity={0.65}
            animate={
              isPlaying
                ? { y: [0, 12, 0], x: [0, 6, 0], rotate: [12, 32, 12] }
                : { y: 0, x: 0, rotate: 12 }
            }
            transition={isPlaying ? { duration: 5.5, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
          />
          <motion.ellipse
            cx={304}
            cy={74}
            rx={4.5}
            ry={2.5}
            fill={PALETTE.innerEar}
            opacity={0.55}
            animate={
              isPlaying
                ? { y: [0, 14, 0], x: [0, -7, 0], rotate: [-15, -38, -15] }
                : { y: 0, x: 0, rotate: -15 }
            }
            transition={isPlaying ? { duration: 6.2, repeat: Infinity, ease: 'easeInOut' } : { duration: 0.2 }}
          />

          {/* Floor Line / Yoga Mat */}
          {sceneMeta.needsMat ? (
            <g>
              <rect
                x={54}
                y={182}
                width={252}
                height={8}
                rx={4}
                fill={PALETTE.matFill}
                stroke={PALETTE.matStroke}
                strokeWidth={1.3}
                opacity={0.85}
              />
              <circle cx={60} cy={186} r={4} fill={PALETTE.matStroke} opacity={0.45} />
            </g>
          ) : (
            <line
              x1={56}
              y1={187}
              x2={304}
              y2={187}
              stroke={PALETTE.furStroke}
              strokeWidth={2}
              strokeLinecap="round"
              opacity={0.65}
            />
          )}

          {/* Exercise-Specific Animated Mochi Cat */}
          {renderScene(sceneId, isPlaying, arrowId, calmArrowId)}
        </svg>
      </div>

      {/* Bottom Form Cue Bar */}
      <div className="px-3 py-2 bg-light-surface-container-lowest/90 dark:bg-dark-surface-container-low/95 border-t border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <MaterialIcon
            name="pets"
            filled
            className="text-body-md text-light-primary dark:text-dark-primary shrink-0"
          />
          <span className="font-body text-label-md text-light-on-surface dark:text-dark-on-surface truncate">
            {sceneMeta.cueTitle}
          </span>
        </div>

        <span className="shrink-0 rounded-full bg-sakura-mist dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary px-2 py-0.5 font-label text-label-sm whitespace-nowrap">
          {isFallback ? `${exercise.groupLabel} • ${exercise.repsLabel}` : exercise.repsLabel}
        </span>
      </div>
    </div>
  );
}
