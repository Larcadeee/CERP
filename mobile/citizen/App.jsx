import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Text, View } from 'react-native'
import { DefaultTheme, NavigationContainer } from '@react-navigation/native'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { api, getToken, loadSettings, setToken } from './src/lib/api'
import { LiveProvider } from './src/lib/live'
import { SessionProvider } from './src/lib/session'
import { colors } from './src/lib/theme'
import AccountScreen from './src/screens/AccountScreen'
import AlertsScreen from './src/screens/AlertsScreen'
import HomeScreen from './src/screens/HomeScreen'
import MapScreen from './src/screens/MapScreen'
import ReportDetailScreen from './src/screens/ReportDetailScreen'
import ReportScreen from './src/screens/ReportScreen'
import ReportsScreen from './src/screens/ReportsScreen'
import SignInScreen from './src/screens/SignInScreen'

const Tab = createBottomTabNavigator()
const Stack = createNativeStackNavigator()

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.paper,
    card: colors.surface,
    text: colors.ink,
    border: colors.line,
    primary: colors.critical,
  },
}

function Tabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.inkFaint,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '700', letterSpacing: 0.2 },
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Reports" component={ReportsScreen} />
      <Tab.Screen name="Location" component={MapScreen} />
      <Tab.Screen name="Alerts" component={AlertsScreen} />
      <Tab.Screen name="Account" component={AccountScreen} />
    </Tab.Navigator>
  )
}

export default function App() {
  const [booting, setBooting] = useState(true)
  const [user, setUser] = useState(null)

  useEffect(() => {
    let cancelled = false

    async function boot() {
      await loadSettings()

      const token = await getToken()

      if (token) {
        try {
          const payload = await api.me()
          if (!cancelled) setUser(payload.data.user)
        } catch {
          await setToken(null)
        }
      }

      if (!cancelled) setBooting(false)
    }

    boot()

    return () => {
      cancelled = true
    }
  }, [])

  const session = useMemo(
    () => ({
      user,
      signIn: (nextUser) => setUser(nextUser),
      updateUser: (nextUser) => setUser(nextUser),
      signOut: async () => {
        try {
          await api.logout()
        } catch {
          /* token may already be invalid */
        }

        await setToken(null)
        setUser(null)
      },
    }),
    [user]
  )

  if (booting) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.critical, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: colors.white, fontSize: 26, fontWeight: '800', letterSpacing: -0.6 }}>
          SOS
        </Text>
        <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 10, letterSpacing: 2, marginTop: 6 }}>
          DISPATCH CITIZEN
        </Text>
        <ActivityIndicator color={colors.white} style={{ marginTop: 24 }} />
      </View>
    )
  }

  return (
    <SafeAreaProvider>
      <SessionProvider value={session}>
        <LiveProvider userId={user?.id ?? null}>
          <NavigationContainer theme={navigationTheme}>
            <StatusBar style={user ? 'dark' : 'light'} />
            <Stack.Navigator
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.paper },
                animation: 'slide_from_right',
              }}
            >
              {user ? (
                <>
                  <Stack.Screen name="Tabs" component={Tabs} />
                  <Stack.Screen
                    name="Report"
                    component={ReportScreen}
                    options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
                  />
                  <Stack.Screen name="ReportDetail" component={ReportDetailScreen} />
                </>
              ) : (
                <Stack.Screen name="SignIn" component={SignInScreen} />
              )}
            </Stack.Navigator>
          </NavigationContainer>
        </LiveProvider>
      </SessionProvider>
    </SafeAreaProvider>
  )
}
