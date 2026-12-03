import { useCallback, useEffect, useState } from 'react'
import {
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useIsFocused } from '@react-navigation/native'
import StepBar from '../components/StepBar'
import { Card, SectionTitle, SeverityTag, StatusPill } from '../components/ui'
import { api } from '../lib/api'
import { elapsedLabel } from '../lib/format'
import { useLive } from '../lib/live'
import { useSession } from '../lib/session'
import { colors, severityColor } from '../lib/theme'

const HOTLINE = process.env.EXPO_PUBLIC_EMERGENCY_HOTLINE ?? ''

export default function HomeScreen({ navigation }) {
  const { user } = useSession()
  const isFocused = useIsFocused()
  const { version, state: socketState } = useLive()

  const [incidents, setIncidents] = useState([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    try {
      const [incidentsPayload, notificationsPayload] = await Promise.all([
        api.myIncidents({ per_page: 20 }),
        api.notifications({ unread: 1, per_page: 1 }),
      ])

      setIncidents(incidentsPayload.data)
      setUnread(notificationsPayload.meta?.unread ?? 0)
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
    const timer = setInterval(load, 12000)

    return () => clearInterval(timer)
  }, [isFocused, load, version])

  async function refresh() {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }

  const active = incidents.filter((incident) => incident.status.is_active)
  const latest = active[0] ?? null
  const past = incidents.filter((incident) => !incident.status.is_active).slice(0, 3)

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greeting}>Hi, {user?.name?.split(' ')[0] ?? 'neighbor'}</Text>
          <Text style={styles.headerSub}>
            {active.length > 0 ? `${active.length} live report` : 'No live reports'}
          </Text>
        </View>

        <View style={styles.socketPill}>
          <View
            style={[
              styles.socketDot,
              { backgroundColor: socketState === 'subscribed' ? colors.ok : colors.high },
            ]}
          />
          <Text style={styles.socketText}>{socketState === 'subscribed' ? 'live' : 'sync'}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />}
      >
        <View style={styles.sosCard}>
          <Text style={styles.sosTitle}>What happened?</Text>
          <Text style={styles.sosSub}>
            Report it here and the city dispatch desk gets your exact position.
          </Text>

          <View style={styles.sosWrap}>
            <View style={styles.ringOuter} />
            <View style={styles.ringInner} />
            <Pressable
              onPress={() => navigation.navigate('Report')}
              accessibilityRole="button"
              accessibilityLabel="Report an emergency"
              style={({ pressed }) => [styles.sosButton, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}
            >
              <Text style={styles.sosLabel}>SOS</Text>
              <Text style={styles.sosCaption}>TAP TO REPORT</Text>
            </Pressable>
          </View>

          {error ? (
            <Text style={styles.error}>{error}</Text>
          ) : (
            <Text style={styles.sosHint}>Only for a real emergency — it alerts responders right away.</Text>
          )}
        </View>

        <View style={styles.actionsRow}>
          {HOTLINE ? (
            <TouchableOpacity
              style={styles.actionCard}
              activeOpacity={0.85}
              onPress={() => Linking.openURL(`tel:${HOTLINE}`)}
              accessibilityRole="button"
            >
              <View style={styles.actionBadge}>
                <Text style={styles.actionBadgeText}>☎</Text>
              </View>
              <Text style={styles.actionTitle}>Call hotline</Text>
              <Text style={styles.actionBody}>{HOTLINE}</Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            style={styles.actionCard}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Alerts')}
            accessibilityRole="button"
          >
            <View style={[styles.actionBadge, { backgroundColor: colors.accentSoft }]}>
              <Text style={[styles.actionBadgeText, { color: colors.accent }]}>●</Text>
            </View>
            <Text style={styles.actionTitle}>Alerts</Text>
            <Text style={styles.actionBody}>{unread > 0 ? `${unread} unread` : 'Nothing new'}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            activeOpacity={0.85}
            onPress={() => navigation.navigate('Reports')}
            accessibilityRole="button"
          >
            <View style={[styles.actionBadge, { backgroundColor: '#F4F0FF' }]}>
              <Text style={[styles.actionBadgeText, { color: '#6A4CD6' }]}>≡</Text>
            </View>
            <Text style={styles.actionTitle}>My reports</Text>
            <Text style={styles.actionBody}>{incidents.length} total</Text>
          </TouchableOpacity>
        </View>

        {latest ? (
          <View style={{ marginTop: 20 }}>
            <SectionTitle right={<Text style={styles.counter}>{elapsedLabel(latest.reported_at)}</Text>}>
              Your live report
            </SectionTitle>

            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => navigation.navigate('ReportDetail', { id: latest.id })}
            >
              <Card style={[styles.liveCard, { borderLeftColor: severityColor(latest.severity.value) }]}>
                <View style={styles.cardRow}>
                  <StatusPill status={latest.status} />
                  <SeverityTag severity={latest.severity} />
                </View>

                <Text style={styles.cardTitle} numberOfLines={2}>
                  {latest.title}
                </Text>
                <Text style={styles.cardMeta}>
                  {latest.reference} · {latest.type.label}
                </Text>

                <StepBar statusValue={latest.status.value} />

                <Text style={styles.cardLink}>Follow the response →</Text>
              </Card>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ marginTop: 20 }}>
            <SectionTitle>Your live report</SectionTitle>
            <Card>
              <Text style={styles.emptyTitle}>Nothing open</Text>
              <Text style={styles.emptyBody}>
                When you file a report it stays here, with every status change until responders close it.
              </Text>
            </Card>
          </View>
        )}

        <View style={{ marginTop: 20 }}>
          <SectionTitle
            right={
              <Pressable onPress={() => navigation.navigate('Reports')} hitSlop={8}>
                <Text style={styles.link}>See all</Text>
              </Pressable>
            }
          >
            Earlier reports
          </SectionTitle>

          {past.length === 0 ? (
            <Text style={styles.muted}>{loading ? 'Loading…' : 'Closed reports will be listed here.'}</Text>
          ) : (
            <Card style={{ padding: 0 }}>
              {past.map((incident, index) => (
                <TouchableOpacity
                  key={incident.id}
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate('ReportDetail', { id: incident.id })}
                  style={[styles.pastRow, index === past.length - 1 ? { borderBottomWidth: 0 } : null]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pastTitle} numberOfLines={1}>
                      {incident.title}
                    </Text>
                    <Text style={styles.pastMeta}>
                      {incident.reference} · {elapsedLabel(incident.reported_at)}
                    </Text>
                  </View>
                  <StatusPill status={incident.status} />
                </TouchableOpacity>
              ))}
            </Card>
          )}
        </View>
      </ScrollView>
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
  greeting: { fontSize: 20, fontWeight: '800', color: colors.ink, letterSpacing: -0.4 },
  headerSub: { fontSize: 11, color: colors.inkFaint, marginTop: 2 },
  socketPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  socketDot: { width: 6, height: 6, borderRadius: 3, marginRight: 5 },
  socketText: { fontSize: 10, fontWeight: '700', color: colors.inkSoft, letterSpacing: 0.6, textTransform: 'uppercase' },
  content: { padding: 16, paddingBottom: 40 },
  sosCard: {
    backgroundColor: colors.surface,
    borderRadius: 22,
    paddingVertical: 22,
    paddingHorizontal: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  sosTitle: { fontSize: 18, fontWeight: '800', color: colors.ink, letterSpacing: -0.3 },
  sosSub: {
    fontSize: 12,
    color: colors.inkSoft,
    textAlign: 'center',
    marginTop: 5,
    lineHeight: 17,
    maxWidth: 260,
  },
  sosWrap: { width: 232, height: 232, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  ringOuter: {
    position: 'absolute',
    width: 232,
    height: 232,
    borderRadius: 116,
    borderWidth: 1,
    borderColor: '#F6D5D1',
  },
  ringInner: {
    position: 'absolute',
    width: 196,
    height: 196,
    borderRadius: 98,
    borderWidth: 1,
    borderColor: '#F2BDB6',
  },
  sosButton: {
    width: 164,
    height: 164,
    borderRadius: 82,
    backgroundColor: colors.critical,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#E8483C',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  sosLabel: { color: colors.white, fontSize: 34, fontWeight: '800', letterSpacing: 1 },
  sosCaption: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 9,
    letterSpacing: 1.6,
    fontWeight: '700',
    marginTop: 2,
  },
  sosHint: { fontSize: 10, color: colors.inkFaint, marginTop: 10, textAlign: 'center' },
  error: { fontSize: 11, color: colors.critical, marginTop: 10, textAlign: 'center' },
  actionsRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  actionCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
  },
  actionBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#FDECEA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBadgeText: { fontSize: 14, color: colors.critical, fontWeight: '700' },
  actionTitle: { fontSize: 12, fontWeight: '700', color: colors.ink, marginTop: 8 },
  actionBody: { fontSize: 10, color: colors.inkFaint, marginTop: 2 },
  counter: { fontSize: 11, color: colors.inkFaint },
  liveCard: { borderLeftWidth: 4, padding: 15 },
  cardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: 9, lineHeight: 21 },
  cardMeta: { fontSize: 11, color: colors.inkFaint, marginTop: 3 },
  cardLink: { fontSize: 11, fontWeight: '700', color: colors.accent, marginTop: 12 },
  link: { fontSize: 11, fontWeight: '700', color: colors.accent },
  muted: { fontSize: 12, color: colors.inkFaint },
  emptyTitle: { fontSize: 14, fontWeight: '700', color: colors.ink },
  emptyBody: { fontSize: 12, color: colors.inkSoft, marginTop: 4, lineHeight: 18 },
  pastRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  pastTitle: { fontSize: 13, fontWeight: '600', color: colors.ink },
  pastMeta: { fontSize: 10, color: colors.inkFaint, marginTop: 2 },
})
