import { StyleSheet, View } from 'react-native';

// Web keeps a plain circle without adding CanvasKit loading to the mobile feature.
export function DailyProgressSphere({ completed, total }: { completed: number; total: number; fill: number }) {
  return (
    <View style={styles.container} accessible accessibilityRole="image"
      accessibilityLabel={`${completed} of ${total} threads completed`}>
      <View style={styles.sphere} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center' },
  sphere: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#DBE5D8' },
});
