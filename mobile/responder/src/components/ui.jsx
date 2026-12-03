import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { colors, dutyOptions, severityColor, statusColor } from '../lib/theme'

export function Screen({ children, style }) {
  return <View style={[styles.screen, style]}>{children}</View>
}

export function TopBar({ title, subtitle, onBack, right }) {
  return (
    <View style={styles.topBar}>
      <View style={styles.topBarRow}>
        {onBack ? (
          <Pressable onPress={onBack} hitSlop={12} style={styles.backButton} accessibilityRole="button">
            <Text style={styles.backGlyph}>←</Text>
          </Pressable>
        ) : null}

        <View style={{ flex: 1, marginLeft: onBack ? 10 : 0 }}>
          <Text style={styles.topBarTitle} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.topBarSubtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {right}
      </View>
    </View>
  )
}

export function Button({ label, onPress, variant = 'primary', disabled = false, loading = false, style }) {
  const palette = {
    primary: { backgroundColor: colors.ink, borderColor: colors.ink, color: colors.white },
    accept: { backgroundColor: colors.accept, borderColor: colors.accept, color: colors.white },
    danger: { backgroundColor: colors.critical, borderColor: colors.critical, color: colors.white },
    outline: { backgroundColor: colors.surface, borderColor: colors.lineStrong, color: colors.ink },
    ghost: { backgroundColor: 'transparent', borderColor: 'transparent', color: colors.inkSoft },
  }[variant]

  const inactive = disabled || loading

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
          opacity: inactive ? 0.45 : pressed ? 0.86 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.color} size="small" />
      ) : (
        <Text style={[styles.buttonLabel, { color: palette.color }]}>{label}</Text>
      )}
    </Pressable>
  )
}

export function Field({ label, hint, multiline = false, style, ...inputProps }) {
  return (
    <View style={style}>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.inkFaint}
        multiline={multiline}
        style={[styles.input, multiline ? styles.inputMultiline : null]}
        {...inputProps}
      />
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  )
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>
}

export function SectionTitle({ children, right }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={styles.sectionTitle}>{children}</Text>
      {right}
    </View>
  )
}

export function SeverityTag({ severity }) {
  if (!severity) return null

  return (
    <View style={styles.tag}>
      <View style={[styles.dot, { backgroundColor: severityColor(severity.value) }]} />
      <Text style={styles.tagLabel}>{severity.label}</Text>
    </View>
  )
}

export function StatusPill({ status }) {
  if (!status) return null

  return (
    <View style={styles.tag}>
      <View style={[styles.dot, { backgroundColor: statusColor(status.value) }]} />
      <Text style={styles.tagLabel}>{status.label}</Text>
    </View>
  )
}

export function TextTag({ label, tone = colors.inkSoft }) {
  return (
    <View style={[styles.textTag, { borderColor: colors.line }]}>
      <Text style={[styles.textTagLabel, { color: tone }]}>{label}</Text>
    </View>
  )
}

export function DistanceBadge({ value, caption = 'to scene' }) {
  return (
    <View style={styles.distance}>
      <Text style={styles.distanceValue}>{value}</Text>
      <Text style={styles.distanceCaption}>{caption}</Text>
    </View>
  )
}

export function DutyControl({ value, onChange, busy }) {
  return (
    <View style={styles.dutyRow}>
      {dutyOptions.map((option) => {
        const selected = value === option.value

        return (
          <Pressable
            key={option.value}
            onPress={() => (busy ? null : onChange(option.value))}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            style={[
              styles.dutyOption,
              {
                backgroundColor: selected ? colors.ink : colors.surface,
                borderColor: selected ? colors.ink : colors.line,
              },
            ]}
          >
            {option.value === 'available' && !selected ? (
              <View style={[styles.dot, { backgroundColor: colors.ok }]} />
            ) : null}
            <Text style={[styles.dutyLabel, { color: selected ? colors.white : colors.inkSoft }]}>
              {option.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const ASSIGNMENT_STEPS = ['pending', 'accepted', 'en_route', 'arrived', 'completed']

export function StepBar({ statusValue }) {
  const index = ASSIGNMENT_STEPS.indexOf(statusValue)

  return (
    <View style={styles.stepBar}>
      {ASSIGNMENT_STEPS.map((step, position) => (
        <View
          key={step}
          style={[
            styles.stepSegment,
            { backgroundColor: index >= position ? colors.accept : colors.line },
          ]}
        />
      ))}
    </View>
  )
}

export function EmptyState({ title, body }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
    </View>
  )
}

export function Note({ tone = 'high', children }) {
  const border = { high: colors.high, critical: colors.critical, ok: colors.ok }[tone] ?? colors.high

  return (
    <View style={[styles.note, { borderLeftColor: border }]}>
      <Text style={styles.noteText}>{children}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  topBar: {
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  topBarRow: { flexDirection: 'row', alignItems: 'center' },
  backButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  backGlyph: { fontSize: 22, color: colors.ink, lineHeight: 24 },
  topBarTitle: { fontSize: 17, fontWeight: '700', color: colors.ink, letterSpacing: -0.2 },
  topBarSubtitle: { fontSize: 11, color: colors.inkFaint, marginTop: 1 },
  button: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  buttonLabel: { fontSize: 15, fontWeight: '700', letterSpacing: 0.1 },
  fieldLabel: {
    fontSize: 10,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    color: colors.inkFaint,
    marginBottom: 6,
    fontWeight: '700',
  },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.ink,
  },
  inputMultiline: { minHeight: 90, textAlignVertical: 'top' },
  fieldHint: { fontSize: 11, color: colors.inkFaint, marginTop: 5, lineHeight: 15 },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    padding: 14,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 10,
    letterSpacing: 1.3,
    textTransform: 'uppercase',
    color: colors.inkFaint,
    fontWeight: '700',
  },
  tag: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
  tagLabel: { fontSize: 12, color: colors.inkSoft },
  textTag: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    marginRight: 6,
    marginBottom: 6,
  },
  textTagLabel: { fontSize: 11, fontWeight: '600' },
  distance: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: 'center',
  },
  distanceValue: { fontSize: 20, fontWeight: '800', color: colors.ink, letterSpacing: -0.4 },
  distanceCaption: { fontSize: 10, color: colors.inkFaint, marginTop: 2 },
  dutyRow: { flexDirection: 'row', gap: 6 },
  dutyOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 9,
  },
  dutyLabel: { fontSize: 12, fontWeight: '700' },
  stepBar: { flexDirection: 'row', gap: 3, marginTop: 10 },
  stepSegment: { flex: 1, height: 3, borderRadius: 2 },
  empty: { paddingVertical: 18, paddingHorizontal: 2 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  emptyBody: { fontSize: 13, color: colors.inkSoft, marginTop: 4, lineHeight: 19 },
  note: {
    borderLeftWidth: 2,
    backgroundColor: colors.surface,
    borderRadius: 8,
    paddingVertical: 9,
    paddingHorizontal: 11,
  },
  noteText: { fontSize: 12, color: colors.inkSoft, lineHeight: 17 },
})
