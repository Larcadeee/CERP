import { useCallback, useEffect, useState } from 'react'
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useIsFocused } from '@react-navigation/native'
import {
  Button,
  Card,
  DistanceBadge,
  Note,
  SectionTitle,
  SeverityTag,
  StatusPill,
  StepBar,
  TextTag,
  TopBar,
} from '../components/ui'
import { api } from '../lib/api'
import { clockLabel, coordinatesLabel, distanceKm, distanceLabel, elapsedLabel } from '../lib/format'
import { useLive } from '../lib/live'
import { useSession } from '../lib/session'
import { colors, nextStep } from '../lib/theme'

export default function AssignmentDetailScreen({ navigation, route }) {
  const { assignmentId, incidentId } = route.params ?? {}
  const { responder } = useSession()
  const isFocused = useIsFocused()
  const { version } = useLive()

  const [incident, setIncident] = useState(null)
  const [assignment, setAssignment] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const [incidentPayload, assignmentPayload] = await Promise.all([
        api.incident(incidentId),
        api.assignments({ history: 1, per_page: 40 }),
      ])

      setIncident(incidentPayload.data)
      setAssignment(assignmentPayload.data.find((entry) => entry.id === assignmentId) ?? null)
      setError(null)
    } catch (exception) {
      setError(exception.message)
    }
  }, [assignmentId, incidentId])

  useEffect(() => {
    if (!isFocused) return undefined

    load()
    const timer = setInterval(load, 8000)

    return () => clearInterval(timer)
  }, [isFocused, load, version])

  async function advance() {
    const step = nextStep(assignment?.status.value)

    if (step === null) return

    if (step.status === 'completed') {
      Alert.alert('Close this job?', 'Mark the incident as resolved for the dispatch desk?', [
        { text: 'Not yet', style: 'cancel' },
        { text: 'Mark complete', onPress: apply },
      ])
      return
    }

    apply()
  }

  async function apply() {
    const step = nextStep(assignment?.status.value)

    if (step === null) return

    setBusy(true)

    try {
      await api.updateStatus(assignment.id, step.status)
      await load()
    } catch (exception) {
      setError(exception.message)
    } finally {
      setBusy(false)
    }
  }

  async function accept() {
    setBusy(true)

    try {
      await api.acknowledge(assignment.id, 'accept')
      await load()
    } catch (exception) {
      setError(exception.message)
    } finally {
      setBusy(false)
    }
  }

  if (incident === null || assignment === null) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <TopBar title="Assignment" onBack={() => navigation.goBack()} />
        <View style={{ padding: 16 }}>
          {error ? <Note tone="critical">{error}</Note> : <Text style={styles.muted}>Loading…</Text>}
        </View>
      </SafeAreaView>
    )
  }

  const position = responder?.location ?? null
  const distance = position ? distanceKm(position, incident.location) : null
  const step = nextStep(assignment.status.value)
  const events = incident.events ?? []

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TopBar
        title={incident.reference}
        subtitle={incident.type.label}
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>
        <Card style={{ padding: 14 }}>
          <View style={styles.rowBetween}>
            <StatusPill status={assignment.status} />
            <Text style={styles.age}>{elapsedLabel(incident.reported_at)}</Text>
          </View>

          <Text style={styles.title}>{incident.title}</Text>

          <View style={styles.tagRow}>
            <SeverityTag severity={incident.severity} />
            <TextTag label={`desk target ${incident.severity.response_target_minutes} min`} />
          </View>

          <StepBar statusValue={assignment.status.value} />
        </Card>

        <View style={styles.metricsRow}>
          <DistanceBadge value={distanceLabel(distance)} caption="from your last fix" />
          <DistanceBadge value={`${incident.responders_needed ?? 1}`} caption="units requested" />
          <DistanceBadge value={clockLabel(incident.reported_at)} caption="reported" />
        </View>

        {step !== null ? (
          <Button
            label={step.label}
            variant={step.tone}
            onPress={advance}
            loading={busy}
            style={{ marginTop: 14 }}
          />
        ) : null}

        {assignment.status.value === 'pending' ? (
          <Button
            label="Acknowledge this assignment"
            variant="accept"
            onPress={accept}
            loading={busy}
            style={{ marginTop: 8 }}
          />
        ) : null}

        <View style={{ marginTop: 18 }}>
          <SectionTitle>Incident</SectionTitle>
          <Card>
            <Text style={styles.description}>{incident.description}</Text>

            <View style={styles.divider} />

            <Text style={styles.detailLabel}>Where</Text>
            <Text style={styles.detailValue}>
              {[incident.address, incident.barangay].filter(Boolean).join(', ') || 'No address given'}
            </Text>
            <Text
              style={styles.link}
              onPress={() =>
                Linking.openURL(
                  `https://www.google.com/maps/dir/?api=1&destination=${incident.location.latitude},${incident.location.longitude}`
                )
              }
            >
              {coordinatesLabel(incident.location.latitude, incident.location.longitude)} · navigate
            </Text>

            <View style={styles.divider} />

            <Text style={styles.detailLabel}>Reported by</Text>
            <Text style={styles.detailValue}>{incident.citizen?.name ?? 'Citizen'}</Text>
            {incident.citizen?.phone ? (
              <Text style={styles.link} onPress={() => Linking.openURL(`tel:${incident.citizen.phone}`)}>
                {incident.citizen.phone} · call reporter
              </Text>
            ) : (
              <Text style={styles.hint}>No callback number on file.</Text>
            )}

            {assignment.notes ? (
              <>
                <View style={styles.divider} />
                <Text style={styles.detailLabel}>Dispatch instructions</Text>
                <Text style={styles.detailValue}>{assignment.notes}</Text>
              </>
            ) : null}
          </Card>
        </View>

        <View style={{ marginTop: 18 }}>
          <SectionTitle right={<Text style={styles.counter}>{events.length}</Text>}>Desk activity</SectionTitle>

          {events.length === 0 ? (
            <Text style={styles.muted}>No activity logged yet.</Text>
          ) : (
            events
              .slice()
              .reverse()
              .map((event) => (
                <View key={event.id} style={styles.eventRow}>
                  <View style={styles.eventDot} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.eventMessage}>{event.message}</Text>
                    <Text style={styles.eventMeta}>
                      {clockLabel(event.created_at)} · {event.type.label}
                    </Text>
                  </View>
                </View>
              ))
          )}
        </View>

        {error ? (
          <View style={{ marginTop: 14 }}>
            <Note tone="critical">{error}</Note>
          </View>
        ) : null}

        <Text style={styles.footer}>
          Status changes here reach the dispatch board immediately and are written to the incident log.
        </Text>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40 },
  muted: { fontSize: 12, color: colors.inkFaint },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  age: { fontSize: 11, color: colors.inkFaint },
  title: { fontSize: 19, fontWeight: '800', color: colors.ink, marginTop: 8, lineHeight: 24, letterSpacing: -0.3 },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 9, flexWrap: 'wrap' },
  metricsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  counter: { fontSize: 11, color: colors.inkFaint },
  description: { fontSize: 14, lineHeight: 21, color: colors.ink },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 12 },
  detailLabel: { fontSize: 9, letterSpacing: 1.3, textTransform: 'uppercase', color: colors.inkFaint, fontWeight: '700' },
  detailValue: { fontSize: 13, color: colors.ink, marginTop: 3, lineHeight: 18 },
  hint: { fontSize: 11, color: colors.inkFaint, marginTop: 4 },
  link: { fontSize: 11, color: colors.moderate, marginTop: 5 },
  eventRow: { flexDirection: 'row', paddingVertical: 7 },
  eventDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong, marginTop: 7, marginRight: 9 },
  eventMessage: { fontSize: 12, color: colors.ink, lineHeight: 17 },
  eventMeta: { fontSize: 10, color: colors.inkFaint, marginTop: 2 },
  footer: { fontSize: 11, color: colors.inkFaint, lineHeight: 16, marginTop: 18 },
})
