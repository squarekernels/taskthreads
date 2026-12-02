import { Canvas, Circle, Skia } from '@shopify/react-native-skia';
import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, AppState, Dimensions, StyleSheet, View } from 'react-native';
import { cancelAnimation, Easing, useDerivedValue, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { subscribeToDailyCelebration, type CelebrationEvent } from '@/utils/daily-celebration';

const COLORS = ['#263C35', '#78927D', '#DBE5D8', '#F4EEDF'];
const DURATION = 2400;
const COUNT = 30;
type Fleck = { x: number; startY: number; drift: number; size: number; rotation: number; color: string };

function makeFlecks(width: number, height: number, seed: number): Fleck[] {
  let state = seed | 0;
  const random = () => {
    state = (state * 1664525 + 1013904223) | 0;
    return (state >>> 0) / 4294967296;
  };
  return Array.from({ length: COUNT }, () => ({
    x: random() * width,
    startY: -20 - random() * height * 0.5,
    drift: (random() - 0.5) * 100,
    size: 3 + random() * 5,
    rotation: random() * Math.PI,
    color: COLORS[Math.floor(random() * COLORS.length)],
  }));
}

export function DailyConfettiOverlay() {
  const reduceMotionInitial = useReducedMotion();
  const [reduceMotion, setReduceMotion] = useState(reduceMotionInitial);
  const [event, setEvent] = useState<CelebrationEvent | null>(null);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const [visibleEvent, setVisibleEvent] = useState<CelebrationEvent | null>(null);
  const progress = useSharedValue(0);
  const { width, height } = Dimensions.get('window');
  const flecks = useMemo(() => event ? makeFlecks(width, height, event.id * 9187) : [], [event, height, width]);

  useEffect(() => subscribeToDailyCelebration((next) => {
    setEvent(next);
    setVisibleEvent(next);
  }), []);

  useEffect(() => {
    let disposed = false;
    let receivedEvent = false;
    const motionSub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      receivedEvent = true;
      setReduceMotion(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (!disposed && !receivedEvent) setReduceMotion(enabled);
    }).catch((error) => console.error('Unable to read reduced motion preference', error));
    const appSub = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => {
      disposed = true;
      motionSub.remove();
      appSub.remove();
    };
  }, []);

  useEffect(() => {
    if (!visibleEvent) {
      cancelAnimation(progress);
      return;
    }
    cancelAnimation(progress);
    const elapsed = Math.max(0, Date.now() - visibleEvent.startedAt);
    progress.set(Math.min(1, elapsed / DURATION));
    if (!reduceMotion && foreground && elapsed < DURATION) {
      progress.set(withTiming(1, { duration: DURATION - elapsed, easing: Easing.linear }));
    }
    if (reduceMotion || Date.now() - visibleEvent.startedAt >= DURATION || !foreground) {
      const end = setTimeout(() => setVisibleEvent(null), 0);
      return () => clearTimeout(end);
    }
    const remaining = Math.max(0, DURATION - (Date.now() - visibleEvent.startedAt));
    const timer = setTimeout(() => setVisibleEvent(null), remaining);
    return () => {
      clearTimeout(timer);
      cancelAnimation(progress);
    };
  }, [foreground, progress, reduceMotion, visibleEvent]);

  useEffect(() => () => {
    cancelAnimation(progress);
  }, [progress]);

  if (!visibleEvent || reduceMotion || !foreground) return null;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.overlay}>
      <Canvas style={styles.canvas}>
        {flecks.map((fleck, index) => (
          <FleckShape key={`${visibleEvent.id}-${index}`} fleck={fleck} index={index} progress={progress} width={width} height={height} />
        ))}
      </Canvas>
    </View>
  );
}

function FleckShape({ fleck, index, progress, width, height }: { fleck: Fleck; index: number; progress: { value: number }; width: number; height: number }) {
  const cx = useDerivedValue(() => {
    const t = Math.min(1, progress.value + index * 0.003);
    return Math.max(0, Math.min(width, fleck.x + Math.sin(t * 8 + fleck.rotation) * fleck.drift));
  }, [fleck, height, index, progress, width]);
  const cy = useDerivedValue(() => {
    const t = Math.min(1, progress.value + index * 0.003);
    return fleck.startY + t * (height + Math.abs(fleck.startY) + 20) + t * t * 150;
  }, [fleck, height, index, progress]);
  const color = useDerivedValue(() => {
    const t = Math.min(1, progress.value + index * 0.003);
    const opacity = Math.max(0, 1 - Math.max(0, (t - 0.68) / 0.32));
    const result = Skia.Color(fleck.color);
    result[3] = opacity;
    return result;
  }, [fleck.color, index, progress]);
  return <Circle cx={cx} cy={cy} r={fleck.size} color={color} />;
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, zIndex: 1000 },
  canvas: { flex: 1 },
});
