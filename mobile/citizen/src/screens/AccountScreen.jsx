import { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, Card, Field, Note, SectionTitle, TopBar } from '../components/ui'
import { api, getBaseUrl, setBaseUrl } from '../lib/api'
import { useSession } from '../lib/session'
import { colors } from '../lib/theme'

export default function AccountScreen({ navigation }) {
  const { user, signOut } = useSession()

  const [serverUrl, setServerUrl] = useState(getBaseUrl())
  const [serverState, setServerState] = useState('idle')
  const [serverMessage, setServerMessage] = useState(null)
  const [busy, setBusy] = useState(false)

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

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TopBar title="Account" subtitle={user?.email} />

      <ScrollView contentContainerStyle={styles.content}>
        <Card>
          <Text style={styles.name}>{user?.name}</Text>
          <Text style={styles.meta}>{user?.email}</Text>
          {user?.phone ? <Text style={styles.meta}>{user.phone}</Text> : null}
          <Text style={styles.role}>{user?.role?.label ?? 'Citizen'}</Text>
        </Card>

        <View style={{ marginTop: 20 }}>
          <SectionTitle>Dispatch server</SectionTitle>
          <Field
            label="API address"
            value={serverUrl}
            onChangeText={setServerUrl}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="http://192.168.1.10:8000/api/v1"
            hint="On a real phone, use your computer's address on the local network — not localhost."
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
          Dispatch Citizen · reports go only to the city dispatch desk. In an emergency where life is at
          risk, call the emergency hotline as well.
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
  role: {
    marginTop: 10,
    alignSelf: 'flex-start',
    fontSize: 10,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    fontWeight: '700',
    color: colors.inkFaint,
  },
  footer: { fontSize: 11, color: colors.inkFaint, lineHeight: 16, marginTop: 24 },
})
