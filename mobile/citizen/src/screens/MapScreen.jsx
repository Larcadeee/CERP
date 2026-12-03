import { useCallback, useEffect, useState } from 'react'
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useIsFocused } from '@react-navigation/native'
import * as Location from 'expo-location'
import { Button, Card, Note, SectionTitle, StatusPill } from '../components/ui'
import { api } from '../lib/api'
import { coordinatesLabel, distanceKm, distanceLabel } from '../lib/format'
import { useLive } from '../lib/live'
import { colors } from '../lib/theme'

export default function MapScreen({ navigation }) {
  const isFocused = useIsFocused()
  const { version, state: socketState } = useLive()

  const [position, setPosition] = useState(null)
  const [status, setStatus] = useState('idle')
  const [incident, setIncident] = useState(null)
  const [error, setError] = useState(null)

  const locate = useCallback(async () => {
    setStatus('locating')

    try {
      const permission = await Location.requestForegroundPermissionsAsync()

      if (permission.status !== 'granted') {
        setStatus('denied')
        return
      }

      const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High })

      setPosition({
        latitude: Number(current.coords.latitude.toFixed(6)),
        longitude: Number(current.coords.longitude.toFixed(6)),
        accuracy: current.coords.accuracy ?? null,
      })
      setStatus('ready')
      setError(null)
    } catch (exception) {
      setStatus('error')
      setError(exception.message)
    }
  }, [])

  const loadIncident = useCallback(async () => {
    try {
      const payload = await api.myIncidents({ status: 'active', per_page: 5 })
      setIncident(payload.data[0] ?? null)
    } catch (exception) {
      setError(exception.message)
    }
  }, [])

  useEffect(() => {
    if (!isFocused) return undefined

    locate()
    loadIncident()
    const timer = setInterval(loadIncident, 12000)

    return () => clearInterval(timer)
  }, [isFocused, locate, loadIncident, version])

  const unit = incident?.assignments?.find((assignment) => assignment.status?.is_open)?.responder ?? null
  const unitDistance = position && unit?.location ? distanceKm(position, unit.location) : null
  const incidentDistance =
    position && incident?.location ? distanceKm(position, incident.location) : null

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Your location</Text>
          <Text style={styles.subtitle}>
            {status === 'ready' ? 'Sharing while the app is open' : status === 'locating' ? 'Locating…' : 'Not available'}
          </Text>
        </View>
        <View style={styles.socketPill}>
          <View
            style={[
              styles.dot,
              { backgroundColor: socketState === 'subscribed' ? colors.ok : colors.high },
            ]}
          />
          <Text style={styles.socketText}>{socketState === 'subscribed' ? 'live' : 'sync'}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.mapCard}>
          <View style={styles.ringOuter} />
          <View style={styles.ringInner} />
          <View style={styles.ringTight} />
          <View style={styles.pin}>
            <View style={styles.pinDot} />
          </View>

          <Text style={styles.coords}>{coordinatesLabel(position?.latitude, position?.longitude)}</Text>
          <Text style={styles.accuracy}>
            {position?.accuracy ? `Accurate to about ${Math.round(position.accuracy)} m` : 'Waiting for a GPS fix'}
          </Text>

          <Pressable onPress={locate} style={styles.refresh} accessibilityRole="button">
            <Text style={styles.refreshLabel}>{status === 'locating' ? 'Locating…' : 'Refresh position'}</Text>
          </Pressable>
        </View>

        {status === 'denied' ? (
          <View style={{ marginTop: 12 }}>
            <Note tone="critical">
              Location permission is off. Reports can still be filed, but the pin has to be placed by hand.
            </Note>
          </View>
        ) : null}

        {error ? (
          <View style={{ marginTop: 12 }}>
            <Note tone="critical">{error}</Note>
          </View>
        ) : null}

        <View style={{ marginTop: 20 }}>
          <SectionTitle>Active response</SectionTitle>

          {incident === null ? (
            <Card>
              <Text style={styles.emptyTitle}>No live report</Text>
              <Text style={styles.emptyBody}>
                Once you file a report, the responding unit and its distance from you appear here.
              </Text>
            </Card>
          ) : (
            <Card>
              <View style={styles.rowBetween}>
                <StatusPill status={incident.status} />
                <Text style={styles.meta}>{incident.reference}</Text>
              </View>

              <Text style={styles.cardTitle}>{incident.title}</Text>

              <View style={styles.metrics}>
                <Metric label="Incident" value={distanceLabel(incidentDistance)} caption="from you" />
                <Metric
                  label={unit?.unit_code ?? 'Unit'}
                  value={unit ? distanceLabel(unitDistance) : '—'}
                  caption={unit ? unit.duty_status?.label ?? 'assigned' : 'not assigned'}
                />
              </View>

              <Button
                label="Open directions in maps"
                variant="outline"
                onPress={() =>
                  Linking.openURL(
                    `https://www.google.com/maps/dir/?api=1&destination=${incident.location.latitude},${incident.location.longitude}`
                  )
                }
                style={{ marginTop: 12 }}
              />

              <Pressable
                onPress={() => navigation.navigate('ReportDetail', { id: incident.id })}
                style={{ marginTop: 10 }}
                accessibilityRole="button"
              >
                <Text style={styles.link}>Follow this report →</Text>
              </Pressable>
            </Card>
          )}
        </View>

        <Text style={styles.footer}>
          Dispatch sees this position only while a report is open; the app stops reading your location when it
          is in the background.
        </Text>
      </ScrollView>
    </SafeAreaView>
  )
}

function Metric({ label, value, caption }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricCaption}>{caption}</Text>
    </View>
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
  title: { fontSize: 20, fontWeight: '800', color: colors.ink, letterSpacing: -0.4 },
  subtitle: { fontSize: 11, color: colors.inkFaint, marginTop: 2 },
  socketPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  socketText: { fontSize: 10, fontWeight: '700', color: colors.inkSoft, letterSpacing: 0.6, textTransform: 'uppercase' },
  dot: { width: 6, height: 6, borderRadius: 3, marginRight: 5 },
  content: { padding: 16, paddingBottom: 40 },
  mapCard: {
    height: 300,
    backgroundColor: '#EDF3F5',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  ringOuter: {
    position: 'absolute',
    width: 250,
    height: 250,
    borderRadius: 125,
    borderWidth: 1,
    borderColor: '#CFE3E8',
  },
  ringInner: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 1,
    borderColor: '#B7D6DD',
  },
  ringTight: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
    borderWidth: 1,
    borderColor: '#9BC8D1',
  },
  pin: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent },
  coords: { position: 'absolute', bottom: 46, fontSize: 13, fontWeight: '700', color: colors.ink },
  accuracy: { position: 'absolute', bottom: 30, fontSize: 10, color: colors.inkSoft },
  refresh: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    left: 0,
    paddingVertical: 9,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    alignItems: 'center',
  },
  refreshLabel: { fontSize: 11, fontWeight: '700', color: colors.accent },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
  emptyBody: { fontSize: 12, color: colors.inkSoft, marginTop: 4, lineHeight: 18 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  meta: { fontSize: 10, color: colors.inkFaint },
  cardTitle: { fontSize: 15, fontWeight: '700', color: colors.ink, marginTop: 8, lineHeight: 20 },
  metrics: { flexDirection: 'row', gap: 8, marginTop: 12 },
  metric: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    padding: 11,
    backgroundColor: colors.paper,
  },
  metricLabel: { fontSize: 9, letterSpacing: 1, textTransform: 'uppercase', color: colors.inkFaint, fontWeight: '700' },
  metricValue: { fontSize: 18, fontWeight: '800', color: colors.ink, marginTop: 3 },
  metricCaption: { fontSize: 10, color: colors.inkFaint, marginTop: 2 },
  link: { fontSize: 11, fontWeight: '700', color: colors.accent },
  footer: { fontSize: 11, color: colors.inkFaint, lineHeight: 16, marginTop: 18 },
})
