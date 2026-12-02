import { StyleSheet, View } from 'react-native';

// Web keeps a plain circle without adding CanvasKit loading to the mobile feature.
export function DailyProgressSphere({ worked, total }: { worked: number; total: number; fill: number; celebration: number }) {
  return (
    <View style={styles.container} accessible accessibilityRole="image"
      accessibilityLabel={`Worked on ${worked} of ${total} threads today`}>
      <View style={styles.sphere} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingBottom: 24 },
  sphere: { width: 136, height: 136, borderRadius: 68, backgroundColor: '#DBE5D8' },
});
