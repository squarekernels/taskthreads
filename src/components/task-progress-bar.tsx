import { StyleSheet, View } from 'react-native';

export function TaskProgressBar({ completed, total }: { completed: number; total: number }) {
  const fraction = total > 0 ? Math.min(1, Math.max(0, completed / total)) : 0;
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Task completion"
      accessibilityValue={{ min: 0, max: Math.max(1, total), now: completed, text: `${completed} of ${total} tasks completed` }}
      style={styles.track}>
      <View style={[styles.fill, { width: `${fraction * 100}%` }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: '#DDE5DA' },
  fill: { height: '100%', borderRadius: 4, backgroundColor: '#456C55' },
});
