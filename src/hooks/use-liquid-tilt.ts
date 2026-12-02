import { isDevice } from 'expo-device';
import { useFocusEffect } from 'expo-router';
import { DeviceMotion } from 'expo-sensors';
import { useCallback } from 'react';
import { AppState, Platform } from 'react-native';
import { cancelAnimation, useSharedValue, withSpring } from 'react-native-reanimated';

import { filteredGravity, type Gravity, gravityTilt } from '@/utils/liquid-tilt';

export function useLiquidTilt(enabled: boolean) {
  const tilt = useSharedValue(0);

  useFocusEffect(useCallback(() => {
    const reset = () => {
      cancelAnimation(tilt);
      tilt.set(0);
    };
    reset();
    if (!enabled || !isDevice || Platform.OS === 'web') return;

    let disposed = false;
    let generation = 0;
    let subscription: ReturnType<typeof DeviceMotion.addListener> | undefined;
    let watchdog: ReturnType<typeof setInterval> | undefined;
    let gravity: Gravity | null = null;
    let target = 0;
    let lastSample = 0;

    const stop = () => {
      generation++;
      subscription?.remove();
      subscription = undefined;
      clearInterval(watchdog);
      gravity = null;
      target = 0;
      reset();
    };

    const start = async () => {
      stop();
      const current = generation;
      const active = () => !disposed && generation === current && AppState.currentState === 'active';
      try {
        if (!await DeviceMotion.isAvailableAsync() || !active()) return;
        if (Platform.OS === 'ios') {
          let permission = await DeviceMotion.getPermissionsAsync();
          if (!active()) return;
          if (!permission.granted && permission.canAskAgain) permission = await DeviceMotion.requestPermissionsAsync();
          if (!permission.granted || !active()) return;
        }
        DeviceMotion.setUpdateInterval(50); // 20 Hz; Reanimated interpolates on the UI thread.
        subscription = DeviceMotion.addListener((motion) => {
          if (!active()) return;
          lastSample = Date.now();
          gravity = filteredGravity(motion, gravity);
          if (!gravity) {
            target = 0;
            reset();
            return;
          }
          // The app is locked to portrait, matching DeviceMotion's device axes.
          const angle = gravityTilt(gravity, target);
          if (Math.abs(angle - target) < 0.003) return;
          target = angle;
          tilt.set(withSpring(angle, { duration: 400, dampingRatio: 0.8 }));
        });
        lastSample = Date.now();
        watchdog = setInterval(() => {
          if (Date.now() - lastSample > 1000) {
            gravity = null;
            target = 0;
            reset();
          }
        }, 1000);
      } catch (error) {
        if (active()) {
          stop();
          console.warn('Daily momentum motion unavailable', error);
        }
      }
    };

    if (AppState.currentState === 'active') void start();
    const appSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void start();
      else stop();
    });
    return () => {
      disposed = true;
      stop();
      appSubscription.remove();
    };
  }, [enabled, tilt]));

  return tilt;
}
