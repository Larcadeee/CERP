import { useCallback, useEffect, useState } from 'react'
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useIsFocused } from '@react-navigation/native'
import { EmptyState, Note, TopBar } from '../components/ui'
import { api } from '../lib/api'
import { elapsedLabel } from '../lib/format'
import { useLive } from '../lib/live'
import { colors } from '../lib/theme'

export default function AlertsScreen({ navigation }) {
  const isFocused = useIsFocused()
  const { version } = useLive()

  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    try {
      const payload = await api.notifications({ per_page: 40 })
      setItems(payload.data)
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

  async function markAll() {
    try {
      await api.markAllRead()
      await load()
    } catch (exception) {
      setError(exception.message)
    }
  }

  async function open(notification) {
    try {
      if (!notification.read_at) {
        await api.markRead(notification.id)
        setItems((current) =>
          current.map((entry) =>
            entry.id === notification.id ? { ...entry, read_at: new Date().toISOString() } : entry
          )
        )
      }
    } catch {
      /* reading must never block navigation */
    }

    const assignmentId = notification.data?.assignment_id
    const incidentId = notification.data?.incident_id ?? notification.incident_id

    if (assignmentId && incidentId) {
      navigation.navigate('AssignmentDetail', { assignmentId, incidentId })
    }
  }

  const unread = items.filter((item) => !item.read_at).length

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <TopBar
        title="Alerts"
        subtitle={unread > 0 ? `${unread} unread` : 'All caught up'}
        right={
          unread > 0 ? (
            <Pressable onPress={markAll} hitSlop={10} accessibilityRole="button">
              <Text style={styles.markAll}>Mark all read</Text>
            </Pressable>
          ) : null
        }
      />

      {error ? (
        <View style={{ padding: 16 }}>
          <Note tone="critical">{error}</Note>
        </View>
      ) : null}

      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          loading ? (
            <Text style={styles.loading}>Loading…</Text>
          ) : (
            <EmptyState
              title="No dispatch alerts yet"
              body="New assignments and incident updates from the desk appear here."
            />
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => open(item)}
            style={({ pressed }) => [
              styles.row,
              item.read_at ? null : styles.rowUnread,
              { opacity: pressed ? 0.8 : 1 },
            ]}
            accessibilityRole="button"
          >
            <View style={[styles.dot, item.read_at ? null : styles.dotUnread]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.body}>{item.body}</Text>
              <Text style={styles.meta}>{elapsedLabel(item.created_at)}</Text>
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  markAll: { fontSize: 11, fontWeight: '700', color: colors.moderate },
  list: { padding: 16, paddingBottom: 40 },
  loading: { fontSize: 12, color: colors.inkFaint },
  row: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  rowUnread: { borderLeftWidth: 3, borderLeftColor: colors.accept },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.line, marginTop: 6, marginRight: 10 },
  dotUnread: { backgroundColor: colors.critical },
  title: { fontSize: 13, fontWeight: '700', color: colors.ink },
  body: { fontSize: 12, color: colors.inkSoft, marginTop: 3, lineHeight: 17 },
  meta: { fontSize: 10, color: colors.inkFaint, marginTop: 5 },
})
