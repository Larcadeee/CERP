import { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, Card, DutyControl, Field, Note, SectionTitle, TopBar } from '../components/ui'
import { api, getBaseUrl, setBaseUrl } from '../lib/api'
import { useSession } from '../lib/session'
import { colors } from '../lib/theme'

export default function AccountScreen() {
  const { user, responder, setResponder, signOut } = useSession()

  const [serverUrl, setServerUrl] = useState(getBaseUrl())
  const [serverState, setServerState] = useState('idle')
  const [serverMessage, setServerMessage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [dutyBusy, setDutyBusy] = useState(false)
  const [dutyError, setDutyError] = useState(null)

  async function saveServer() {
    setBusy(true)
    setServerState('checking')
    setServerMessage(null)

    try {
      await setBaseUrl(serverUrl)
      const payload = await api.meta()
      setServerState('ok')
      setServerMessage(`Connected · poll every ${payload.data.poll_interval_seconds}s`)
    } catch (exception) {
      setServerState('error')
      setServerMessage(exception.message)
    } finally {
      setBusy(false)
    }
  }

  async function changeDuty(next) {
    if (dutyBusy) return

    setDutyBusy(true)
    setDutyError(null)

    try {
      const payload = await api.setDutyStatus(next)
      setResponder(payload.data)
    } catch (exception) {
      setDutyError(exception.message)
    } finally {
      setDutyBusy(false)
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TopBar title="Account" subtitle={responder?.unit_code ?? undefined} />

      <ScrollView contentContainerStyle={styles.content}>
        <Card>
          <Text style={styles.name}>{responder?.unit_code ?? user?.name}</Text>
          <Text style={styles.meta}>{user?.name}</Text>
          <Text style={styles.meta}>{user?.email}</Text>
          {user?.phone ? <Text style={styles.meta}>{user.phone}</Text> : null}

          <View style={styles.badgeRow}>
            <Text style={styles.badge}>{responder?.responder_type?.label ?? 'Responder'}</Text>
            <Text style={styles.badge}>{responder?.agency ?? 'Dispatch'}</Text>
          </View>
        </Card>

        <View style={{ marginTop: 20 }}>
          <SectionTitle>Duty status</SectionTitle>
          <DutyControl
            value={responder?.duty_status?.value ?? 'offline'}
            onChange={changeDuty}
            busy={dutyBusy}
          />
          <Text style={styles.hint}>
            Available units receive new dispatches and share their GPS. Off duty stops location sharing.
          </Text>
          {dutyError ? (
            <View style={{ marginTop: 10 }}>
              <Note tone="critical">{dutyError}</Note>
            </View>
          ) : null}
        </View>

        <View style={{ marginTop: 22 }}>
          <SectionTitle>Dispatch server</SectionTitle>
          <Field
            label="API address"
            value={serverUrl}
            onChangeText={setServerUrl}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="http://192.168.1.10:8000/api/v1"
            hint="On a real phone use your computer's LAN address, not localhost."
          />

          {serverMessage ? (
            <View style={{ marginTop: 10 }}>
              <Note tone={serverState === 'error' ? 'critical' : 'ok'}>{serverMessage}</Note>
            </View>
          ) : null}

          <Button
            label={busy ? 'Checking…' : 'Save and test connection'}
            variant="outline"
            onPress={saveServer}
            loading={busy}
            style={{ marginTop: 10 }}
          />
        </View>

        <View style={{ marginTop: 24 }}>
          <SectionTitle>Session</SectionTitle>
          <Button label="Sign out" variant="outline" onPress={signOut} />
        </View>

        <Text style={styles.footer}>
          Dispatch Responder · assignments and status changes are written to the incident log by the
          dispatch API.
        </Text>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 16, paddingBottom: 40 },
  name: { fontSize: 19, fontWeight: '800', color: colors.ink },
  meta: { fontSize: 12, color: colors.inkSoft, marginTop: 3 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  badge: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.inkSoft,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  hint: { fontSize: 11, color: colors.inkFaint, lineHeight: 16, marginTop: 8 },
  footer: { fontSize: 11, color: colors.inkFaint, lineHeight: 16, marginTop: 24 },
})
