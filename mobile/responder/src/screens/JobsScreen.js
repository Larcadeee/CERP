import { useCallback, useEffect, useState } from 'react'
import { Alert, Modal, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useIsFocused } from '@react-navigation/native'
import {
  Button,
  Card,
  DutyControl,
  EmptyState,
  Field,
  Note,
  SectionTitle,
  StepBar,
  TextTag,
} from '../components/ui'
import { api } from '../lib/api'
import { distanceKm, distanceLabel, elapsedLabel } from '../lib/format'
import { useLive } from '../lib/live'
import { useSession } from '../lib/session'
import { useLocationBroadcast } from '../lib/useLocationBroadcast'
import { colors, nextStep, severityColor } from '../lib/theme'

export default function JobsScreen({ navigation }) {
  const { responder, setResponder } = useSession()
  const isFocused = useIsFocused()
  const { version, state: socketState } = useLive()

  const [assignments, setAssignments] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [dutyBusy, setDutyBusy] = useState(false)
  const [declining, setDeclining] = useState(null)
  const [declineReason, setDeclineReason] = useState('')

  const duty = responder?.duty_status?.value ?? 'offline'
  const gps = useLocationBroadcast(duty !== 'offline')
  const position = gps.coords ?? responder?.location ?? null

  const load = useCallback(async () => {
    try {
      const payload = await api.assignments({ history: 1, per_page: 40 })
      setAssignments(payload.data)
      setError(null)
    } catch (exception) {
      setError(exception.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!isFocused) return undefined

    load()
    const timer = setInterval(load, 10000)

    return () => clearInterval(timer)
  }, [isFocused, load, version])

  async function refresh() {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }

  async function changeDuty(next) {
    if (next === duty || dutyBusy) return

    setDutyBusy(true)

    try {
      const payload = await api.setDutyStatus(next)
      setResponder(payload.data)
      setError(null)
    } catch (exception) {
      setError(exception.message)
    } finally {
      setDutyBusy(false)
    }
  }

  async function accept(assignment) {
    setBusyId(assignment.id)

    try {
      await api.acknowledge(assignment.id, 'accept')
      await load()
      navigation.navigate('AssignmentDetail', {
        assignmentId: assignment.id,
        incidentId: assignment.incident.id,
      })
    } catch (exception) {
      setError(exception.message)
    } finally {
      setBusyId(null)
    }
  }

  async function confirmDecline() {
    if (declining === null) return

    if (declineReason.trim().length < 3) {
      setError('Give dispatch a one-line reason for declining.')
      return
    }

    setBusyId(declining.id)

    try {
      await api.acknowledge(declining.id, 'decline', declineReason.trim())
      setDeclining(null)
      setDeclineReason('')
      await load()
    } catch (exception) {
      setError(exception.message)
    } finally {
      setBusyId(null)
    }
  }

  async function advance(assignment) {
    const step = nextStep(assignment.status.value)

    if (step === null) return

    if (step.status === 'completed') {
      Alert.alert('Close this job?', 'Mark the incident as resolved for the dispatch desk?', [
        { text: 'Not yet', style: 'cancel' },
        { text: 'Mark complete', onPress: () => applyStep(assignment, step) },
      ])
      return
    }

    applyStep(assignment, step)
  }

  async function applyStep(assignment, step) {
    setBusyId(assignment.id)

    try {
      await api.updateStatus(assignment.id, step.status)
      await load()
    } catch (exception) {
      setError(exception.message)
    } finally {
      setBusyId(null)
    }
  }

  const open = assignments.filter((assignment) => assignment.status.is_open)
  const incoming = open.filter((assignment) => assignment.status.value === 'pending')
  const active = open.filter((assignment) => assignment.status.value !== 'pending')
  const history = assignments.filter((assignment) => !assignment.status.is_open).slice(0, 6)

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.unit}>{responder?.unit_code ?? 'Unit'}</Text>
          <Text style={styles.headerSub}>
            {responder?.responder_type?.label ?? 'Responder'} · {responder?.agency ?? 'Dispatch'}
          </Text>
        </View>
        <View style={styles.socketPill}>
          <View
            style={[
              styles.dot,
              { backgroundColor: socketState === 'connected' ? colors.ok : colors.high },
            ]}
          />
          <Text style={styles.socketText}>{socketState === 'connected' ? 'live' : 'polling'}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />}
      >
        <DutyControl value={duty} onChange={changeDuty} busy={dutyBusy} />

        <View style={styles.gpsRow}>
          <View
            style={[
              styles.dot,
              { backgroundColor: gps.status === 'sharing' ? colors.ok : gps.error ? colors.critical : colors.inkFaint },
            ]}
          />
          <Text style={styles.gpsText} numberOfLines={2}>
            {gps.status === 'sharing'
              ? `Sharing location · last fix ${gps.lastSentAt ? elapsedLabel(gps.lastSentAt) : 'just now'}`
              : gps.status === 'denied'
                ? 'Location permission is off — dispatch cannot see where you are.'
                : gps.status === 'idle'
                  ? 'Location sharing paused while off duty.'
                  : gps.error ?? 'Locating…'}
          </Text>
        </View>

        {error ? (
          <View style={{ marginBottom: 12 }}>
            <Note tone="critical">{error}</Note>
          </View>
        ) : null}

        <SectionTitle right={<Text style={styles.counter}>{incoming.length}</Text>}>Incoming dispatch</SectionTitle>

        {incoming.length === 0 ? (
          <EmptyState
            title="No new dispatch"
            body="Assignments sent from the dispatch desk land here, with the distance from your current position."
          />
        ) : (
          incoming.map((assignment) => {
            const distance = position && assignment.incident.location
              ? distanceKm(position, assignment.incident.location)
              : null

            return (
              <View
                key={assignment.id}
                style={[styles.job, { borderLeftColor: severityColor(assignment.incident.severity.value) }]}
              >
                <View style={styles.rowBetween}>
                  <Text style={styles.reference}>{assignment.incident.reference}</Text>
                  <Text style={styles.age}>{elapsedLabel(assignment.incident.reported_at)}</Text>
                </View>

                <Text style={styles.jobTitle}>{assignment.incident.title}</Text>

                <View style={styles.tagRow}>
                  <TextTag label={assignment.incident.type.label} />
                  <TextTag
                    label={assignment.incident.severity.label}
                    tone={severityColor(assignment.incident.severity.value)}
                  />
                  <TextTag label={distanceLabel(distance)} />
                </View>

                <Text style={styles.address} numberOfLines={2}>
                  {[assignment.incident.address, assignment.incident.barangay].filter(Boolean).join(', ') ||
                    'Location pinned'}
                </Text>

                <View style={styles.actionRow}>
                  <Button
                    label="I'll respond"
                    variant="accept"
                    onPress={() => accept(assignment)}
                    loading={busyId === assignment.id}
                    style={{ flex: 1 }}
                  />
                  <Button
                    label="Decline"
                    variant="outline"
                    onPress={() => {
                      setDeclining(assignment)
                      setDeclineReason('')
                      setError(null)
                    }}
                    style={{ width: 104 }}
                  />
                </View>
              </View>
            )
          })
        )}

        <View style={{ marginTop: 18 }}>
          <SectionTitle right={<Text style={styles.counter}>{active.length}</Text>}>My active jobs</SectionTitle>

          {active.length === 0 ? (
            <Text style={styles.muted}>Nothing in progress. Accept a dispatch to start one.</Text>
          ) : (
            active.map((assignment) => {
              const step = nextStep(assignment.status.value)
              const distance =
                position && assignment.incident.location
                  ? distanceKm(position, assignment.incident.location)
                  : null

              return (
                <Card key={assignment.id} style={{ marginBottom: 10, padding: 13 }}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.reference}>{assignment.incident.reference}</Text>
                    <Text style={styles.age}>{assignment.status.label}</Text>
                  </View>

                  <Text style={styles.jobTitle}>{assignment.incident.title}</Text>

                  <View style={styles.tagRow}>
                    <TextTag label={`${distanceLabel(distance)} away`} tone={colors.ink} />
                    <TextTag label={assignment.incident.severity.label} />
                  </View>

                  <StepBar statusValue={assignment.status.value} />

                  <View style={[styles.actionRow, { marginTop: 12 }]}>
                    <Button
                      label={step?.label ?? 'Assigned'}
                      variant={step?.tone ?? 'primary'}
                      onPress={() => advance(assignment)}
                      loading={busyId === assignment.id}
                      disabled={step === null}
                      style={{ flex: 1 }}
                    />
                    <Button
                      label="Details"
                      variant="outline"
                      onPress={() =>
                        navigation.navigate('AssignmentDetail', {
                          assignmentId: assignment.id,
                          incidentId: assignment.incident.id,
                        })
                      }
                      style={{ width: 104 }}
                    />
                  </View>
                </Card>
              )
            })
          )}
        </View>

        <View style={{ marginTop: 20 }}>
          <SectionTitle>Recent history</SectionTitle>

          {history.length === 0 && loading ? <Text style={styles.muted}>Loading…</Text> : null}

          {history.length === 0 && !loading ? (
            <Text style={styles.muted}>Completed jobs will be listed here.</Text>
          ) : (
            <Card style={{ padding: 0 }}>
              {history.map((assignment, index) => (
                <View
                  key={assignment.id}
                  style={[styles.historyRow, index === history.length - 1 ? { borderBottomWidth: 0 } : null]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.historyTitle} numberOfLines={1}>
                      {assignment.incident.title}
                    </Text>
                    <Text style={styles.historyMeta}>
                      {assignment.incident.reference} · {assignment.status.label} ·{' '}
                      {elapsedLabel(assignment.assigned_at)}
                    </Text>
                  </View>
                  {assignment.completed_at ? (
                    <Text style={styles.historyTime}>{elapsedLabel(assignment.completed_at)}</Text>
                  ) : null}
                </View>
              ))}
            </Card>
          )}
        </View>
      </ScrollView>

      <Modal visible={declining !== null} transparent animationType="fade" onRequestClose={() => setDeclining(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Decline this dispatch</Text>
            <Text style={styles.modalBody}>
              Dispatch is told why, so another unit can be sent. {declining?.incident.reference}
            </Text>
            <Field
              label="Reason"
              value={declineReason}
              onChangeText={setDeclineReason}
              placeholder="Already committed to another scene"
              style={{ marginTop: 12 }}
            />
            <View style={[styles.actionRow, { marginTop: 14 }]}>
              <Button label="Send decline" variant="danger" onPress={confirmDecline} style={{ flex: 1 }} />
              <Button label="Back" variant="outline" onPress={() => setDeclining(null)} style={{ width: 88 }} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  unit: { fontSize: 19, fontWeight: '800', color: colors.ink, letterSpacing: -0.3 },
  headerSub: { fontSize: 11, color: colors.inkFaint, marginTop: 2 },
  socketPill: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  socketText: { fontSize: 10, fontWeight: '700', color: colors.inkSoft, letterSpacing: 0.6, textTransform: 'uppercase' },
  dot: { width: 7, height: 7, borderRadius: 4, marginRight: 6 },
  content: { padding: 16, paddingBottom: 40 },
  gpsRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10, marginBottom: 16 },
  gpsText: { flex: 1, fontSize: 11, color: colors.inkSoft, lineHeight: 15 },
  counter: { fontSize: 11, color: colors.inkFaint },
  muted: { fontSize: 12, color: colors.inkSoft, lineHeight: 18 },
  job: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderLeftWidth: 4,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  reference: { fontSize: 11, color: colors.inkFaint, letterSpacing: 0.4 },
  age: { fontSize: 11, color: colors.inkSoft },
  jobTitle: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: 6, lineHeight: 21 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  address: { fontSize: 12, color: colors.inkSoft, marginTop: 2, lineHeight: 17 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 13,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  historyTitle: { fontSize: 13, fontWeight: '600', color: colors.ink },
  historyMeta: { fontSize: 10, color: colors.inkFaint, marginTop: 2 },
  historyTime: { fontSize: 10, color: colors.inkFaint },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(16,24,40,0.45)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: colors.surface, borderRadius: 16, padding: 18 },
  modalTitle: { fontSize: 17, fontWeight: '800', color: colors.ink },
  modalBody: { fontSize: 12, color: colors.inkSoft, marginTop: 5, lineHeight: 18 },
})
