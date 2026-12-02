import { Canvas, Circle, Shader, Skia } from '@shopify/react-native-skia';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, AppState, StyleSheet, View } from 'react-native';
import { cancelAnimation, useDerivedValue, useFrameCallback, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { LIQUID_SHADER, SPHERE_SIZE } from '@/components/liquid-sphere-shader';
import { useLiquidTilt } from '@/hooks/use-liquid-tilt';
import { subscribeToDailyCelebration } from '@/utils/daily-celebration';

type Props = { worked: number; total: number; fill: number; celebration: number };

// Existing forest and sage colors used by the home screen's buttons and marks.
const FOREST = [0x26 / 255, 0x3c / 255, 0x35 / 255];
const SAGE = [0xdb / 255, 0xe5 / 255, 0xd8 / 255];

function compileShader() {
  try {
    const effect = Skia.RuntimeEffect.Make(LIQUID_SHADER);
    if (!effect) console.error('Daily progress liquid shader failed to compile');
    return effect;
  } catch (error) {
    console.error('Daily progress liquid shader failed to compile', error);
    return null;
  }
}

export function DailyProgressSphere({ worked, total, fill, celebration }: Props) {
  const effect = useMemo(() => compileShader(), []);
  const initialReduceMotion = useReducedMotion();
  const [reduceMotion, setReduceMotion] = useState(initialReduceMotion);
  const tilt = useLiquidTilt(Boolean(effect) && !reduceMotion);
  const [visible, setVisible] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const time = useSharedValue(0);
  const bubbleTime = useSharedValue(0);
  const level = useSharedValue(fill);
  const burstRemaining = useSharedValue(0);
  const [celebrationStartedAt, setCelebrationStartedAt] = useState<number | null>(null);

  useEffect(() => subscribeToDailyCelebration((event) => setCelebrationStartedAt(event.startedAt)), []);

  useFocusEffect(useCallback(() => {
    setVisible(true);
    return () => setVisible(false);
  }, []));

  useEffect(() => {
    let disposed = false;
    let receivedEvent = false;
    const motionSubscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      receivedEvent = true;
      setReduceMotion(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (!disposed && !receivedEvent) setReduceMotion(enabled);
    }).catch((error) => console.error('Unable to read reduced motion preference', error));
    const appSubscription = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => {
      disposed = true;
      motionSubscription.remove();
      appSubscription.remove();
    };
  }, []);

  useEffect(() => {
    cancelAnimation(level);
    level.set(reduceMotion ? fill : withSpring(fill, {
      duration: 400, dampingRatio: 1, overshootClamping: true,
    }));
  }, [fill, level, reduceMotion]);

  useEffect(() => {
    if (reduceMotion || celebrationStartedAt === null) burstRemaining.set(0);
    else burstRemaining.set(Math.max(0, 2.4 - (Date.now() - celebrationStartedAt) / 1000));
  }, [burstRemaining, celebrationStartedAt, reduceMotion]);

  const { setActive } = useFrameCallback(({ timeSincePreviousFrame }) => {
    const delta = Math.min(timeSincePreviousFrame ?? 0, 64) / 1000;
    time.set(time.get() + delta);
    // Integrate bubble time separately, so a speed change never teleports bubbles.
    bubbleTime.set(bubbleTime.get() + delta * (burstRemaining.get() > 0 ? 3.5 : 1));
    burstRemaining.set(Math.max(0, burstRemaining.get() - delta));
  }, false);

  useEffect(() => {
    setActive(Boolean(effect) && visible && foreground && !reduceMotion);
    return () => setActive(false);
  }, [effect, foreground, reduceMotion, setActive, visible]);

  const uniforms = useDerivedValue(() => ({
    time: time.get(), fill: level.get(), bubbleTime: bubbleTime.get(), tilt: reduceMotion ? 0 : tilt.get(),
    liquidColor: FOREST, lightColor: SAGE,
  }));

  return (
    <View style={styles.container} accessible accessibilityRole="image"
      accessibilityLabel={`Worked on ${worked} of ${total} threads today`}>
      <View style={styles.sphere} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {effect && (
          <Canvas style={styles.canvas}>
            <Circle cx={SPHERE_SIZE / 2} cy={SPHERE_SIZE / 2} r={SPHERE_SIZE / 2}>
              <Shader source={effect} uniforms={uniforms} />
            </Circle>
          </Canvas>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingBottom: 24 },
  sphere: { width: SPHERE_SIZE, height: SPHERE_SIZE, borderRadius: SPHERE_SIZE / 2, overflow: 'hidden', backgroundColor: '#DBE5D8' },
  canvas: { width: SPHERE_SIZE, height: SPHERE_SIZE },
});
