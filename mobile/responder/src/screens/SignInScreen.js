import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Button, Field, Note } from '../components/ui'
import { api, setToken } from '../lib/api'
import { useSession } from '../lib/session'
import { colors } from '../lib/theme'

export default function SignInScreen() {
  const { signIn } = useSession()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  async function submit() {
    setBusy(true)
    setError(null)

    try {
      const payload = await api.login({
        email: email.trim(),
        password,
        client: 'responder',
        device_name: 'expo-responder',
      })

      await setToken(payload.data.token)
      signIn(payload.data.user, payload.data.responder)
    } catch (exception) {
      setError(exception.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <Text style={styles.brandMark}>Dispatch · Responder</Text>
            <Text style={styles.headline}>Answer the call.{'\n'}Then close it out.</Text>
            <Text style={styles.tagline}>
              Assignments from the city dispatch desk, with the address, the route and every status
              change in one place.
            </Text>
          </View>

          <View style={styles.form}>
            <Field
              label="Unit email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              placeholder="alpha.unit@dispatch.test"
              style={{ marginBottom: 14 }}
            />

            <Field
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              placeholder="••••••••"
            />

            {error ? (
              <View style={{ marginTop: 14 }}>
                <Note tone="critical">{error}</Note>
              </View>
            ) : null}

            <Button
              label="Sign in"
              variant="accept"
              onPress={submit}
              loading={busy}
              disabled={email.trim() === '' || password === ''}
              style={{ marginTop: 18 }}
            />

            <Text style={styles.hint}>
              Responder accounts are issued by the dispatch office. Demo unit: alpha.unit@dispatch.test ·
              password “password”.
              {'\n'}
              The server address can be changed after signing in, under Account.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  content: { paddingBottom: 32 },
  brand: { backgroundColor: colors.ink, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 30 },
  brandMark: {
    color: colors.accept,
    fontSize: 10,
    letterSpacing: 2,
    textTransform: 'uppercase',
    fontWeight: '700',
  },
  headline: {
    color: colors.white,
    fontSize: 32,
    lineHeight: 35,
    fontWeight: '800',
    letterSpacing: -0.9,
    marginTop: 12,
  },
  tagline: {
    color: 'rgba(255,255,255,0.62)',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 12,
    maxWidth: 320,
  },
  form: { backgroundColor: colors.paper, paddingHorizontal: 20, paddingTop: 20 },
  hint: { marginTop: 18, fontSize: 11, lineHeight: 17, color: colors.inkFaint },
})
