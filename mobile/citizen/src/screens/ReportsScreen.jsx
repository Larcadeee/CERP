import { useCallback, useEffect, useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useIsFocused } from '@react-navigation/native'
import StepBar from '../components/StepBar'
import { Card, Chip, EmptyState, Note, SectionTitle, SeverityTag, StatusPill } from '../components/ui'
import { api } from '../lib/api'
import { elapsedLabel } from '../lib/format'
import { useLive } from '../lib/live'
import { colors, severityColor } from '../lib/theme'

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
]

export default function ReportsScreen({ navigation }) {
  const isFocused = useIsFocused()
  const { version } = useLive()

  const [incidents, setIncidents] = useState([])
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    try {
      const payload = await api.myIncidents({ per_page: 50 })
      setIncidents(payload.data)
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
    const timer = setInterval(load, 15000)

    return () => clearInterval(timer)
  }, [isFocused, load, version])

  async function refresh() {
    setRefreshing(true)
    await load()
    setRefreshing(false)
  }

  const visible = incidents.filter((incident) =>
    filter === 'all' ? true : filter === 'open' ? incident.status.is_active : !incident.status.is_active
  )

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>My reports</Text>
          <Text style={styles.subtitle}>
            {incidents.length} filed · {incidents.filter((incident) => incident.status.is_active).length} open
          </Text>
        </View>
      </View>

      <View style={styles.filters}>
        {FILTERS.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            selected={filter === option.value}
            onPress={() => setFilter(option.value)}
          />
        ))}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />}
      >
        {error ? (
          <View style={{ marginBottom: 12 }}>
            <Note tone="critical">{error}</Note>
          </View>
        ) : null}

        {loading && visible.length === 0 ? <Text style={styles.muted}>Loading…</Text> : null}

        {!loading && visible.length === 0 ? (
          <EmptyState
            title="No reports here"
            body="Reports you file from the home screen are kept with their full response history."
          />
        ) : null}

        {visible.map((incident) => (
          <TouchableOpacity
            key={incident.id}
            activeOpacity={0.88}
            onPress={() => navigation.navigate('ReportDetail', { id: incident.id })}
          >
            <Card style={[styles.card, { borderLeftColor: severityColor(incident.severity.value) }]}>
              <View style={styles.cardRow}>
                <StatusPill status={incident.status} />
                <Text style={styles.age}>{elapsedLabel(incident.reported_at)}</Text>
              </View>

              <Text style={styles.cardTitle} numberOfLines={2}>
                {incident.title}
              </Text>

              <View style={styles.metaRow}>
                <Text style={styles.meta}>{incident.reference}</Text>
                <Text style={styles.meta}>{incident.type.label}</Text>
                {incident.barangay ? <Text style={styles.meta}>{incident.barangay}</Text> : null}
              </View>

              <View style={styles.tagRow}>
                <SeverityTag severity={incident.severity} />
                <Text style={styles.units}>
                  {(incident.open_assignments_count ?? 0) === 0
                    ? 'No unit yet'
                    : `${incident.open_assignments_count} unit on it`}
                </Text>
              </View>

              <StepBar statusValue={incident.status.value} />
            </Card>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  title: { fontSize: 20, fontWeight: '800', color: colors.ink, letterSpacing: -0.4 },
  subtitle: { fontSize: 11, color: colors.inkFaint, marginTop: 2 },
  filters: { flexDirection: 'row', paddingHorizontal: 16, paddingTop: 12 },
  content: { padding: 16, paddingBottom: 40 },
  muted: { fontSize: 12, color: colors.inkFaint },
  card: { borderLeftWidth: 4, marginBottom: 10, padding: 15 },
  cardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  age: { fontSize: 10, color: colors.inkFaint },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: 8, lineHeight: 21 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  meta: { fontSize: 10, color: colors.inkFaint },
  tagRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 9 },
  units: { fontSize: 10, color: colors.inkSoft, fontWeight: '600' },
})
