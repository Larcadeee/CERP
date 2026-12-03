import { StyleSheet, View } from 'react-native'
import { colors, STEPS } from '../lib/theme'

/**
 * Six segments, one per stage of a report's life. Green up to the current
 * stage, grey ahead of it, flat grey when the report was cancelled.
 */
export default function StepBar({ statusValue }) {
  const currentIndex = STEPS.findIndex((step) => step.value === statusValue)
  const cancelled = statusValue === 'cancelled'
  const resolved = statusValue === 'resolved'

  return (
    <View style={styles.row} accessibilityLabel={`Progress: ${statusValue.replace(/_/g, ' ')}`}>
      {STEPS.map((step, index) => {
        const reached = !cancelled && currentIndex >= index

        return (
          <View
            key={step.value}
            style={[
              styles.segment,
              {
                backgroundColor: cancelled
                  ? colors.line
                  : reached
                    ? resolved
                      ? colors.ok
                      : colors.ink
                    : colors.line,
              },
            ]}
          />
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 3, marginTop: 10 },
  segment: { flex: 1, height: 3 },
})
