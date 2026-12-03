import { useState } from 'react'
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
import { Button, Field, Note } from '../components/ui'
import { api, setToken } from '../lib/api'
import { useSession } from '../lib/session'
import { colors } from '../lib/theme'

export default function SignInScreen() {
  const { signIn } = useSession()
  const [mode, setMode] = useState('signin')
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  function update(key, value) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submit() {
    setBusy(true)
    setError(null)

    try {
      const payload =
        mode === 'signin'
          ? await api.login({
              email: form.email.trim(),
              password: form.password,
              client: 'citizen',
              device_name: 'expo-citizen',
            })
          : await api.register({
              name: form.name.trim(),
              email: form.email.trim(),
              phone: form.phone.trim() || null,
              password: form.password,
              password_confirmation: form.password,
              device_name: 'expo-citizen',
            })

      await setToken(payload.data.token)
      signIn(payload.data.user)
    } catch (exception) {
      setError(exception.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <Text style={styles.brandMark}>Dispatch · Citizen</Text>
            <Text style={styles.headline}>Report it.{'\n'}Watch it move.</Text>
            <Text style={styles.tagline}>
              Send an emergency to the city dispatch desk with your exact location, then follow every
              step until responders close it.
            </Text>
          </View>

          <View style={styles.form}>
            <View style={styles.tabs}>
              {['signin', 'register'].map((option) => (
                <Pressable
                  key={option}
                  onPress={() => {
                    setMode(option)
                    setError(null)
                  }}
                  style={[styles.tab, mode === option ? styles.tabActive : null]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: mode === option }}
                >
                  <Text style={[styles.tabLabel, mode === option ? styles.tabLabelActive : null]}>
                    {option === 'signin' ? 'Sign in' : 'Create account'}
                  </Text>
                </Pressable>
              ))}
            </View>

            {mode === 'register' ? (
              <Field
                label="Full name"
                value={form.name}
                onChangeText={(value) => update('name', value)}
                autoCapitalize="words"
                placeholder="Maria Santos"
                style={{ marginBottom: 14 }}
              />
            ) : null}

            <Field
              label="Email"
              value={form.email}
              onChangeText={(value) => update('email', value)}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              placeholder="you@example.com"
              style={{ marginBottom: 14 }}
            />

            {mode === 'register' ? (
              <Field
                label="Mobile number (optional)"
                value={form.phone}
                onChangeText={(value) => update('phone', value)}
                keyboardType="phone-pad"
                placeholder="0917 000 0000"
                style={{ marginBottom: 14 }}
              />
            ) : null}

            <Field
              label="Password"
              value={form.password}
              onChangeText={(value) => update('password', value)}
              secureTextEntry
              placeholder="At least 8 characters"
            />

            {error ? (
              <View style={{ marginTop: 14 }}>
                <Note tone="critical">{error}</Note>
              </View>
            ) : null}

            <Button
              label={mode === 'signin' ? 'Sign in' : 'Create my account'}
              onPress={submit}
              loading={busy}
              disabled={form.email.trim() === '' || form.password === ''}
              style={{ marginTop: 18 }}
            />

            <Text style={styles.hint}>
              Demo account · citizen@dispatch.test · password “password”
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
    color: colors.live,
    fontSize: 10,
    letterSpacing: 2,
    textTransform: 'uppercase',
    fontWeight: '700',
  },
  headline: {
    color: colors.white,
    fontSize: 34,
    lineHeight: 36,
    fontWeight: '800',
    letterSpacing: -1,
    marginTop: 12,
  },
  tagline: {
    color: 'rgba(255,255,255,0.62)',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 12,
    maxWidth: 320,
  },
  form: {
    backgroundColor: colors.paper,
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  tabs: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 18,
    backgroundColor: colors.surface,
  },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  tabActive: { backgroundColor: colors.ink },
  tabLabel: { fontSize: 13, fontWeight: '600', color: colors.inkSoft },
  tabLabelActive: { color: colors.white },
  hint: {
    marginTop: 18,
    fontSize: 11,
    lineHeight: 17,
    color: colors.inkFaint,
  },
})
