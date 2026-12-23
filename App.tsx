import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from './src/nativeNotifications';
import {
  createNavigationContainerRef,
  NavigationContainer,
  getStateFromPath,
  type LinkingOptions,
} from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackNavigationOptions,
} from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors, Icon, InlineNotice, palette, type IconName } from './src/components/ui';
import { AppProvider, useApp } from './src/context';
import {
  ForgotPasswordScreen,
  LoginScreen,
  RegisterScreen,
  VerifyAccountScreen,
  WelcomeScreen,
} from './src/screens/AuthScreens';
import {
  BookingDetailScreen,
  BookingHistoryScreen,
  CreateRequestScreen,
  LocationPickerScreen,
  MatchingScreen,
  ReviewScreen,
} from './src/screens/BookingScreens';
import {
  AccountScreen,
  NotificationsScreen,
  SavedLocationsScreen,
  SettingsScreen,
  SupportScreen,
} from './src/screens/AccountScreens';
import {
  CategoriesScreen,
  CategoryScreen,
  ProviderProfileScreen,
  SearchScreen,
  ServiceDetailScreen,
} from './src/screens/ExploreScreens';
import HomeScreen from './src/screens/HomeScreen';
import type {
  CustomerTabParamList,
  ProviderTabParamList,
  RootStackParamList,
} from './src/types';
import {
  ProviderActivityScreen,
  ProviderBusinessScreen,
  ProviderDashboardScreen,
  ProviderJobsScreen,
  ProviderSettingsScreen,
} from './src/screens/ProviderScreens';

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator<CustomerTabParamList>();
const ProviderTabs = createBottomTabNavigator<ProviderTabParamList>();
const navigationRef = createNavigationContainerRef<RootStackParamList>();
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ['neybor://', 'https://neybor-mobile-web.pages.dev'],
  getStateFromPath: (path, options) => {
    if (path === '/' || path === '') return undefined;
    return getStateFromPath(path, options);
  },
  config: {
    screens: {
      Welcome: 'welcome', Login: 'login', Register: 'register',
      ForgotPassword: 'forgot-password', VerifyAccount: 'verify-account',
      MainTabs: { path: 'app', screens: { Discover: 'discover', Bookings: 'bookings', Activity: 'activity', Account: 'account' } },
      ProviderTabs: { path: 'provider-app', screens: { Dashboard: 'home', Jobs: 'bookings', Business: 'business', Activity: 'activity', Settings: 'settings' } },
      Search: 'search', Categories: 'categories',
      Category: { path: 'categories/:categoryId/:title', parse: { categoryId: Number } },
      Service: { path: 'services/:serviceId', parse: { serviceId: Number } },
      Provider: { path: 'providers/:providerId', parse: { providerId: Number } },
      Request: { path: 'request/:serviceId', parse: { serviceId: Number } },
      LocationPicker: 'location', SavedLocations: 'saved-locations',
      Matching: { path: 'matching/:bookingId', parse: { bookingId: Number } },
      Booking: { path: 'booking/:bookingId', parse: { bookingId: Number } },
      Notifications: 'notifications', Settings: 'settings', Support: 'support',
      Review: { path: 'review/:bookingId/:providerName', parse: { bookingId: Number } },
    },
  },
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

function CustomerTabs() {
  return (
    <Tabs.Navigator
      initialRouteName="Discover"
      backBehavior="fullHistory"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: palette.ink,
        tabBarInactiveTintColor: palette.faint,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
        tabBarItemStyle: styles.tabItem,
        tabBarIcon: ({ focused }) => {
          const icon: IconName = {
            Discover: 'home',
            Bookings: 'list',
            Activity: 'bell',
            Account: 'user',
          }[route.name] as IconName;
          return (
            <View style={[styles.tabIconWrap, focused && styles.tabIconWrapActive]}>
              <Icon
                name={icon}
                size={21}
                color={focused ? palette.ink : palette.faint}
                weight={focused ? 2.4 : 2}
              />
            </View>
          );
        },
      })}
    >
      <Tabs.Screen
        name="Discover"
        component={HomeScreen}
        options={{ tabBarLabel: 'Discover' }}
      />
      <Tabs.Screen
        name="Bookings"
        component={BookingHistoryScreen}
        options={{ tabBarLabel: 'Bookings' }}
      />
      <Tabs.Screen
        name="Activity"
        component={NotificationsScreen}
        options={{ tabBarLabel: 'Activity' }}
      />
      <Tabs.Screen
        name="Account"
        component={AccountScreen}
        options={{ tabBarLabel: 'Account' }}
      />
    </Tabs.Navigator>
  );
}

function ProviderWorkspace() {
  return (
    <ProviderTabs.Navigator
      initialRouteName="Dashboard"
      backBehavior="fullHistory"
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: palette.ink,
        tabBarInactiveTintColor: palette.faint,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
        tabBarItemStyle: styles.tabItem,
        tabBarIcon: ({ focused }) => {
          const icon: IconName = {
            Dashboard: 'home',
            Jobs: 'list',
            Business: 'document',
            Activity: 'bell',
            Settings: 'settings',
          }[route.name] as IconName;
          return (
            <View style={[styles.tabIconWrap, focused && styles.tabIconWrapActive]}>
              <Icon
                name={icon}
                size={21}
                color={focused ? palette.ink : palette.faint}
                weight={focused ? 2.4 : 2}
              />
            </View>
          );
        },
      })}
    >
      <ProviderTabs.Screen name="Dashboard" component={ProviderDashboardScreen} options={{ tabBarLabel: 'Home' }} />
      <ProviderTabs.Screen name="Jobs" component={ProviderJobsScreen} options={{ tabBarLabel: 'Bookings' }} />
      <ProviderTabs.Screen name="Business" component={ProviderBusinessScreen} options={{ tabBarLabel: 'Business' }} />
      <ProviderTabs.Screen name="Activity" component={ProviderActivityScreen} options={{ tabBarLabel: 'Activity' }} />
      <ProviderTabs.Screen name="Settings" component={ProviderSettingsScreen} options={{ tabBarLabel: 'Settings' }} />
    </ProviderTabs.Navigator>
  );
}

function RootNavigator() {
  const { ready, onboardingComplete, startupError, user } = useApp();

  useEffect(() => {
    if (!user || !navigationRef.isReady() || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const bookingId = Number(url.searchParams.get('booking'));
    if (!Number.isSafeInteger(bookingId) || bookingId <= 0) return;
    if (user.role === 'service_provider') {
      navigationRef.navigate('ProviderTabs', { screen: 'Jobs' });
    } else {
      navigationRef.navigate('Booking', { bookingId });
    }
    url.searchParams.delete('booking');
    window.history.replaceState(null, '', url.toString());
  }, [user]);

  useEffect(() => {
    const subscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const bookingId =
          response.notification.request.content.data?.booking_id;
        if (typeof bookingId === 'number' && navigationRef.isReady()) {
          if (user?.role === 'service_provider') {
            navigationRef.navigate('ProviderTabs', { screen: 'Dashboard' });
          } else {
            navigationRef.navigate('Booking', { bookingId });
          }
        }
      });
    return () => subscription.remove();
  }, [user?.role]);

  if (!ready) {
    return (
      <View style={styles.startup}>
        <ActivityIndicator color={colors.green} size="large" />
        <Text style={styles.startupText}>Getting Neybor ready…</Text>
      </View>
    );
  }

  const stackOptions: NativeStackNavigationOptions = {
    headerShown: false,
    contentStyle: { backgroundColor: colors.paper },
    animation: 'slide_from_right',
  };

  return (
    <NavigationContainer ref={navigationRef} linking={linking}>
      <StatusBar style="dark" />
      {startupError ? (
        <View style={styles.startupNotice}>
          <InlineNotice kind="error" message={startupError} />
        </View>
      ) : null}
      <Stack.Navigator
        initialRouteName={
          user?.role === 'service_provider'
            ? 'ProviderTabs'
            : onboardingComplete
              ? 'MainTabs'
              : 'Welcome'
        }
        screenOptions={stackOptions}
      >
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        <Stack.Screen name="VerifyAccount" component={VerifyAccountScreen} />
        <Stack.Screen
          name="MainTabs"
          component={CustomerTabs}
          options={{ animation: 'fade' }}
        />
        <Stack.Screen name="ProviderTabs" component={ProviderWorkspace} options={{ animation: 'fade' }} />
        <Stack.Screen name="Search" component={SearchScreen} />
        <Stack.Screen name="Categories" component={CategoriesScreen} />
        <Stack.Screen name="Category" component={CategoryScreen} />
        <Stack.Screen name="Service" component={ServiceDetailScreen} />
        <Stack.Screen name="Provider" component={ProviderProfileScreen} />
        <Stack.Screen name="Request" component={CreateRequestScreen} />
        <Stack.Screen name="LocationPicker" component={LocationPickerScreen} />
        <Stack.Screen name="SavedLocations" component={SavedLocationsScreen} />
        <Stack.Screen name="Matching" component={MatchingScreen} />
        <Stack.Screen name="Booking" component={BookingDetailScreen} />
        <Stack.Screen name="Notifications" component={NotificationsScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="Support" component={SupportScreen} />
        <Stack.Screen name="Review" component={ReviewScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <RootNavigator />
      </AppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  startup: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: colors.paper,
  },
  startupText: { color: colors.muted, fontSize: 13 },
  startupNotice: {
    position: 'absolute',
    top: 50,
    left: 12,
    right: 12,
    zIndex: 2,
  },
  tabBar: {
    minHeight: 64,
    paddingTop: 8,
    paddingBottom: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: palette.line,
    backgroundColor: palette.white,
    elevation: 0,
  },
  tabItem: { paddingVertical: 2 },
  tabLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.1 },
  tabIconWrap: {
    width: 40,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconWrapActive: { backgroundColor: palette.brandSoft },
});
