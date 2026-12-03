import { useEffect, useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import * as Location from 'expo-location'
import { Button, Chip, Field, Note, SectionTitle, TopBar } from '../components/ui'
import { api } from '../lib/api'
import { coordinatesLabel } from '../lib/format'
import { colors, severityColor } from '../lib/theme'

const FALLBACK_TYPES = [
  { value: 'fire', label: 'Fire' },
  { value: 'medical', label: 'Medical' },
  { value: 'crime', label: 'Crime' },
  { value: 'vehicular_accident', label: 'Road crash' },
  { value: 'flood', label: 'Flood' },
  { value: 'landslide', label: 'Landslide' },
  { value: 'earthquake', label: 'Earthquake' },
  { value: 'other', label: 'Other' },
]

const FALLBACK_SEVERITIES = [
  { value: 'low', label: 'Low' },
  { value: 'moderate', label: 'Moderate' },
  { value: 'high', label: 'High' },
  { value: 'critical', label: 'Critical' },
]

const NUDGE_METERS = 25

export default function ReportScreen({ navigation }) {
  const [types, setTypes] = useState(FALLBACK_TYPES)
  const [severities, setSeverities] = useState(FALLBACK_SEVERITIES)

  const [type, setType] = useState('fire')
  const [severity, setSeverity] = useState('high')
  const [description, setDescription] = useState('')
  const [address, setAddress] = useState('')
  const [barangay, setBarangay] = useState('')

  const [coords, setCoords] = useState(null)
  const [latitudeText, setLatitudeText] = useState('')
  const [longitudeText, setLongitudeText] = useState('')
  const [accuracy, setAccuracy] = useState(null)
  const [source, setSource] = useState('gps')
  const [fixState, setFixState] = useState('locating')

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    api
      .meta()
      .then((payload) => {
        if (payload.data.incident_types?.length) {
          setTypes(payload.data.incident_types.map((entry) => ({ value: entry.value, label: entry.label })))
        }

        if (payload.data.incident_severities?.length) {
          setSeverities(
            payload.data.incident_severities.map((entry) => ({ value: entry.value, label: entry.label }))
          )
        }
      })
      .catch(() => {
        /* the fallback vocabulary above keeps the form usable offline */
      })
  }, [])

  useEffect(() => {
    acquireFix()
  }, [])

  useEffect(() => {
    if (!coords) return
    setLatitudeText(coords.latitude.toFixed(6))
    setLongitudeText(coords.longitude.toFixed(6))
  }, [coords])

  async function acquireFix() {
    setFixState('locating')

    try {
      const permission = await Location.requestForegroundPermissionsAsync()

      if (permission.status !== 'granted') {
        setFixState('denied')
        return
      }

      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })

      setCoords({
        latitude: Number(position.coords.latitude.toFixed(6)),
        longitude: Number(position.coords.longitude.toFixed(6)),
      })
      setAccuracy(position.coords.accuracy ?? null)
      setSource('gps')
      setFixState('ready')
    } catch {
      setFixState('error')
    }
  }

  function nudge(direction) {
    if (!coords) return

    const latitudeStep = NUDGE_METERS / 111320
    const longitudeStep = NUDGE_METERS / (111320 * Math.max(0.1, Math.cos((coords.latitude * Math.PI) / 180)))
    const deltas = {
      north: [latitudeStep, 0],
      south: [-latitudeStep, 0],
      east: [0, longitudeStep],
      west: [0, -longitudeStep],
    }

    const [deltaLatitude, deltaLongitude] = deltas[direction]

    setCoords({
      latitude: Number((coords.latitude + deltaLatitude).toFixed(6)),
      longitude: Number((coords.longitude + deltaLongitude).toFixed(6)),
    })
    setSource('manual')
  }

  function commitCoordinate(key, raw) {
    const parsed = Number(String(raw).replace(',', '.'))

    if (!coords || Number.isNaN(parsed)) return

    setCoords({ ...coords, [key]: Number(parsed.toFixed(6)) })
    setSource('manual')
  }

  async function submit() {
    if (!coords) {
      setError('We need your location before this report can be sent.')
      return
    }

    if (description.trim().length < 10) {
      setError('Describe what is happening in a sentence or two, so responders bring the right equipment.')
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      const payload = await api.report({
        type,
        severity,
        description: description.trim(),
        address: address.trim() || null,
        barangay: barangay.trim() || null,
        latitude: coords.latitude,
        longitude: coords.longitude,
        location_accuracy: accuracy,
        location_source: source,
      })

      navigation.replace('ReportDetail', { id: payload.data.id })
    } catch (exception) {
      setError(exception.message)
      setSubmitting(false)
    }
  }

  const fixMessage =
    fixState === 'locating'
      ? 'Finding your GPS position…'
      : fixState === 'denied'
        ? 'Location permission was declined. Turn it on in settings, or place the pin by hand below.'
        : fixState === 'error'
          ? 'No GPS fix available. Place the pin by hand below.'
          : accuracy
            ? `GPS fix · accurate to about ${Math.round(accuracy)} m`
            : 'GPS fix acquired'

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <TopBar title="New report" subtitle="Straight to the dispatch desk" onBack={() => navigation.goBack()} />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <SectionTitle>What is happening</SectionTitle>
          <View style={styles.chipRow}>
            {types.map((option) => (
              <Chip
                key={option.value}
                label={option.label}
                selected={type === option.value}
                onPress={() => setType(option.value)}
              />
            ))}
          </View>

          <View style={{ marginTop: 16 }}>
            <SectionTitle>How urgent is it</SectionTitle>
            <View style={styles.chipRow}>
              {severities.map((option) => (
                <Chip
                  key={option.value}
                  label={option.label}
                  color={severityColor(option.value)}
                  selected={severity === option.value}
                  onPress={() => setSeverity(option.value)}
                />
              ))}
            </View>
            <Text style={styles.helper}>
              Critical means lives are in immediate danger. Use it honestly — it moves you to the front of
              the queue.
            </Text>
          </View>

          <Field
            label="What can you see"
            value={description}
            onChangeText={setDescription}
            placeholder="Smoke coming from the second floor, two people still inside."
            multiline
            maxLength={2000}
            style={{ marginTop: 16 }}
          />

          <View style={{ marginTop: 18 }}>
            <SectionTitle
              right={
                <Pressable onPress={acquireFix} accessibilityRole="button">
                  <Text style={styles.link}>Refresh GPS</Text>
                </Pressable>
              }
            >
              Where
            </SectionTitle>

            <View style={styles.fixCard}>
              <Text style={styles.fixLabel}>
                {source === 'manual' ? 'Pin placed by hand' : 'Pin from this phone'}
              </Text>
              <Text style={styles.fixValue}>{coordinatesLabel(coords?.latitude, coords?.longitude)}</Text>
              <Text
                style={[
                  styles.fixHint,
                  fixState === 'denied' || fixState === 'error' ? { color: colors.critical } : null,
                ]}
              >
                {fixMessage}
              </Text>

              <View style={styles.pad}>
                <View style={styles.padRow}>
                  <NudgeButton label="↑ north" onPress={() => nudge('north')} />
                </View>
                <View style={styles.padRow}>
                  <NudgeButton label="← west" onPress={() => nudge('west')} />
                  <View style={{ width: 8 }} />
                  <NudgeButton label="east →" onPress={() => nudge('east')} />
                </View>
                <View style={styles.padRow}>
                  <NudgeButton label="↓ south" onPress={() => nudge('south')} />
                </View>
              </View>

              <Text style={styles.fixHint}>
                Taps move the pin {NUDGE_METERS} m. You can also type exact coordinates below.
              </Text>
            </View>

            <View style={styles.coordinateRow}>
              <Field
                label="Latitude"
                value={latitudeText}
                onChangeText={setLatitudeText}
                onBlur={() => commitCoordinate('latitude', latitudeText)}
                keyboardType="numbers-and-punctuation"
                style={{ flex: 1, marginRight: 8 }}
              />
              <Field
                label="Longitude"
                value={longitudeText}
                onChangeText={setLongitudeText}
                onBlur={() => commitCoordinate('longitude', longitudeText)}
                keyboardType="numbers-and-punctuation"
                style={{ flex: 1 }}
              />
            </View>
          </View>

          <View style={{ marginTop: 16 }}>
            <Field
              label="Street or landmark"
              value={address}
              onChangeText={setAddress}
              placeholder="Blk 7 Lot 12, Mabini Street"
              style={{ marginBottom: 12 }}
            />
            <Field
              label="Barangay"
              value={barangay}
              onChangeText={setBarangay}
              placeholder="Poblacion"
            />
          </View>

          {error ? (
            <View style={{ marginTop: 14 }}>
              <Note tone="critical">{error}</Note>
            </View>
          ) : null}

          <Button
            label={submitting ? 'Sending…' : 'Send to the dispatch desk'}
            variant="danger"
            onPress={submit}
            loading={submitting}
            style={{ marginTop: 18 }}
          />

          <Text style={styles.footer}>
            Only file a report when there is a real emergency. False reports pull responders away from
            people who need them.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

function NudgeButton({ label, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.nudge, { opacity: pressed ? 0.7 : 1 }]}
    >
      <Text style={styles.nudgeLabel}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap' },
  helper: { fontSize: 11, color: colors.inkFaint, lineHeight: 16, marginTop: 2 },
  link: { fontSize: 11, fontWeight: '700', color: colors.moderate },
  fixCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
  },
  fixLabel: { fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.inkFaint, fontWeight: '600' },
  fixValue: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: 4 },
  fixHint: { fontSize: 11, color: colors.inkSoft, marginTop: 4, lineHeight: 16 },
  pad: { marginTop: 12, alignItems: 'center' },
  padRow: { flexDirection: 'row', marginBottom: 6 },
  nudge: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  nudgeLabel: { fontSize: 11, fontWeight: '600', color: colors.inkSoft },
  coordinateRow: { flexDirection: 'row', marginTop: 12 },
  footer: { fontSize: 11, color: colors.inkFaint, lineHeight: 16, marginTop: 14 },
})
