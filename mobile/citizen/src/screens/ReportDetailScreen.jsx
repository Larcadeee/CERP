import { useCallback, useEffect, useState } from 'react'
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useIsFocused } from '@react-navigation/native'
import StepBar from '../components/StepBar'
import { Button, Card, Note, SectionTitle, SeverityTag, TopBar } from '../components/ui'
import { api } from '../lib/api'
import { useLive } from '../lib/live'
import { clockLabel, coordinatesLabel, elapsedLabel } from '../lib/format'
import { colors, severityColor, STEPS, statusColor } from '../lib/theme'

const CANCELLABLE = ['reported', 'verified', 'dispatched', 'en_route']

export default function ReportDetailScreen({ navigation, route }) {
  const id = route.params?.id
  const isFocused = useIsFocused()
  const { version } = useLive()

  const [incident, setIncident] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const payload = await api.incident(id)
      setIncident(payload.data)
      setError(null)
    } catch (exception) {
      setError(exception.message)
    }
  }, [id])

  useEffect(() => {
    if (!isFocused) return undefined

    load()
    const timer = setInterval(load, 8000)

    return () => clearInterval(timer)
  }, [isFocused, load, version])

  function askToCancel() {
    Alert.alert(
      'Cancel this report?',
      'Dispatch will be told the emergency is no longer there. Only do this if the situation is over.',
      [
        { text: 'Keep it open', style: 'cancel' },
        { text: 'Cancel report', style: 'destructive', onPress: cancelReport },
      ]
    )
  }

  async function cancelReport() {
    setBusy(true)

    try {
      const payload = await api.cancelIncident(id, null)
      setIncident(payload.data)
    } catch (exception) {
      setError(exception.message)
    } finally {
      setBusy(false)
    }
  }

  if (incident === null) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <TopBar title="Report" onBack={() => navigation.goBack()} />
        <View style={{ padding: 16 }}>
          {error ? <Note tone="critical">{error}</Note> : <Text style={styles.loading}>Loading the report…</Text>}
        </View>
      </SafeAreaView>
    )
  }

  const assignments = incident.assignments ?? []
  const events = incident.events ?? []
  const cancelled = incident.status.value === 'cancelled'
  const currentIndex = STEPS.findIndex((step) => step.value === incident.status.value)

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TopBar
        title={incident.reference}
        subtitle={incident.type.label}
        onBack={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={styles.heroRow}>
            <View style={[styles.heroDot, { backgroundColor: statusColor(incident.status.value) }]} />
            <Text style={styles.heroStatus}>{incident.status.label}</Text>
          </View>
          <Text style={styles.heroTitle}>{incident.title}</Text>
          <View style={styles.heroMeta}>
            <SeverityTag severity={incident.severity} />
            <Text style={styles.heroAge}>{elapsedLabel(incident.reported_at)}</Text>
          </View>
          <StepBar statusValue={incident.status.value} />
        </View>

        {cancelled ? (
          <View style={{ marginTop: 12 }}>
            <Note tone="critical">This report was cancelled. Nobody is responding to it.</Note>
          </View>
        ) : (
          <Card style={{ marginTop: 12 }}>
            {STEPS.map((step, index) => {
              const reached = currentIndex >= index
              const current = currentIndex === index

              return (
                <View key={step.value} style={styles.stepRow}>
                  <View
                    style={[
                      styles.stepMarker,
                      {
                        backgroundColor: reached ? statusColor(step.value) : colors.surface,
                        borderColor: reached ? statusColor(step.value) : colors.line,
                      },
                    ]}
                  />
                  <Text
                    style={[
                      styles.stepLabel,
                      { color: reached ? colors.ink : colors.inkFaint, fontWeight: current ? '700' : '500' },
                    ]}
                  >
                    {step.label}
                  </Text>
                  {current ? <Text style={styles.stepNow}>now</Text> : null}
                </View>
              )
            })}
          </Card>
        )}

        <View style={{ marginTop: 18 }}>
          <SectionTitle right={<Text style={styles.counter}>{assignments.length}</Text>}>Responders</SectionTitle>

          {assignments.length === 0 ? (
            <Text style={styles.muted}>
              No unit assigned yet. The dispatch desk sees your report and picks the nearest available unit.
            </Text>
          ) : (
            <Card style={{ padding: 0 }}>
              {assignments.map((assignment, index) => (
                <View
                  key={assignment.id}
                  style={[styles.unitRow, index === assignments.length - 1 ? { borderBottomWidth: 0 } : null]}
                >
                  <View style={styles.unitBadge}>
                    <Text style={styles.unitBadgeLabel}>
                      {(assignment.responder?.unit_code ?? 'U').slice(-2)}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.unitName}>{assignment.responder?.unit_code ?? 'Unit'}</Text>
                    <Text style={styles.unitMeta}>
                      {assignment.responder?.responder_type?.label ?? 'Responder'} ·{' '}
                      {assignment.status?.label}
                    </Text>
                  </View>
                  <Text style={styles.unitTime}>
                    {assignment.arrived_at ? clockLabel(assignment.arrived_at) : ''}
                  </Text>
                </View>
              ))}
            </Card>
          )}
        </View>

        <View style={{ marginTop: 18 }}>
          <SectionTitle>Your report</SectionTitle>
          <Card>
            <Text style={styles.description}>{incident.description}</Text>

            <View style={styles.divider} />

            <Text style={styles.detailLabel}>Where</Text>
            <Text style={styles.detailValue}>
              {[incident.address, incident.barangay].filter(Boolean).join(', ') || 'No address given'}
            </Text>
            <Text
              style={styles.coordinates}
              onPress={() =>
                Linking.openURL(
                  `https://www.google.com/maps/dir/?api=1&destination=${incident.location.latitude},${incident.location.longitude}`
                )
              }
            >
              {coordinatesLabel(incident.location.latitude, incident.location.longitude)} · open in maps
            </Text>

            <View style={styles.divider} />

            <Text style={styles.detailLabel}>Filed</Text>
            <Text style={styles.detailValue}>
              {clockLabel(incident.reported_at)} · {elapsedLabel(incident.reported_at)}
            </Text>

            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10 }}>
              <View
                style={[
                  styles.severityBar,
                  { backgroundColor: severityColor(incident.severity.value) },
                ]}
              />
              <Text style={styles.detailValue}>
                {incident.severity.label} · desk target {incident.severity.response_target_minutes} min
              </Text>
            </View>
          </Card>
        </View>

        <View style={{ marginTop: 18 }}>
          <SectionTitle right={<Text style={styles.counter}>{events.length}</Text>}>Updates</SectionTitle>

          {events.length === 0 ? (
            <Text style={styles.muted}>No updates logged yet.</Text>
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

        {CANCELLABLE.includes(incident.status.value) ? (
          <Button
            label="Cancel this report"
            variant="outline"
            onPress={askToCancel}
            loading={busy}
            style={{ marginTop: 20 }}
          />
        ) : null}

        <Text style={styles.footer}>
          This screen refreshes itself every few seconds. Keep the app open if you want to follow the
          response live.
        </Text>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40 },
  loading: { fontSize: 12, color: colors.inkFaint },
  hero: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center' },
  heroDot: { width: 8, height: 8, marginRight: 7 },
  heroStatus: { fontSize: 11, letterSpacing: 1.2, textTransform: 'uppercase', fontWeight: '700', color: colors.inkSoft },
  heroTitle: { fontSize: 20, fontWeight: '800', color: colors.ink, marginTop: 7, letterSpacing: -0.3, lineHeight: 25 },
  heroMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 9 },
  heroAge: { fontSize: 11, color: colors.inkFaint },
  stepRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6 },
  stepMarker: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, marginRight: 10 },
  stepLabel: { fontSize: 13, flex: 1 },
  stepNow: { fontSize: 10, color: colors.inkFaint, textTransform: 'uppercase', letterSpacing: 1 },
  counter: { fontSize: 11, color: colors.inkFaint },
  muted: { fontSize: 12, color: colors.inkSoft, lineHeight: 18 },
  unitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  unitBadge: {
    width: 30,
    height: 30,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  unitBadgeLabel: { fontSize: 10, fontWeight: '700', color: colors.ink },
  unitName: { fontSize: 14, fontWeight: '700', color: colors.ink },
  unitMeta: { fontSize: 11, color: colors.inkFaint, marginTop: 2 },
  unitTime: { fontSize: 11, color: colors.inkSoft },
  description: { fontSize: 14, lineHeight: 21, color: colors.ink },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 12 },
  detailLabel: { fontSize: 9, letterSpacing: 1.3, textTransform: 'uppercase', color: colors.inkFaint, fontWeight: '600' },
  detailValue: { fontSize: 13, color: colors.ink, marginTop: 3, flex: 1 },
  coordinates: { fontSize: 11, color: colors.moderate, marginTop: 4 },
  severityBar: { width: 3, height: 16, marginRight: 8 },
  eventRow: { flexDirection: 'row', paddingVertical: 7 },
  eventDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.lineStrong, marginTop: 7, marginRight: 9 },
  eventMessage: { fontSize: 12, color: colors.ink, lineHeight: 17 },
  eventMeta: { fontSize: 10, color: colors.inkFaint, marginTop: 2 },
  footer: { fontSize: 11, color: colors.inkFaint, lineHeight: 16, marginTop: 18 },
})
