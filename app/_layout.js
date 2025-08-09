import { Stack } from "expo-router";
import { Platform, StatusBar } from "react-native";
import { useEffect } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {

  useEffect(() => {
    SplashScreen.hideAsync();
  }, []);

  const commonHeaderStyle = {
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  };

  const commonHeaderTitleStyle = {
    fontSize: 18,
    color: "#1a1a2e",
    fontWeight: "600",
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar 
          barStyle="dark-content" 
          backgroundColor="#ffffff" 
          translucent={false}
        />
        <Stack
          screenOptions={{
            headerStyle: commonHeaderStyle,
            headerTitleStyle: commonHeaderTitleStyle,
            headerTintColor: "#2563eb",
            headerTitleAlign: "center",
            headerBackTitleVisible: false,
            animation: Platform.OS === "ios" ? "slide_from_right" : "fade_from_bottom",
            animationDuration: 300,
            gestureEnabled: true,
            gestureDirection: "horizontal",
            headerShadowVisible: true,
          }}
        >
          {/* Landing/Welcome Screen */}
          <Stack.Screen 
            name="index" 
            options={{ 
              headerShown: false,
              animation: "fade",
            }} 
          />
          
          {/* Authentication Screens */}
          <Stack.Screen 
            name="login" 
            options={{ 
              headerShown: false,
              animation: "slide_from_bottom",
              presentation: "modal",
            }} 
          />
          <Stack.Screen 
            name="signup" 
            options={{ 
              headerShown: false,
              animation: "slide_from_bottom",
              presentation: "modal",
            }} 
          />
          
          {/* Main Tab Navigator */}
          <Stack.Screen 
            name="(tabs)" 
            options={{ 
              headerShown: false,
              animation: "fade",
            }} 
          />
          
          {/* Club Related Screens */}
          <Stack.Screen 
            name="clubs" 
            options={{ 
              title: "Discover Clubs",
              headerStyle: {
                ...commonHeaderStyle,
                backgroundColor: "#f8fafc",
              },
              headerLeft: () => null,
              animation: "slide_from_right",
            }} 
          />
          <Stack.Screen 
            name="createClub" 
            options={{ 
              title: "Create New Club",
              headerStyle: {
                ...commonHeaderStyle,
                backgroundColor: "#fef3c7",
              },
              presentation: "modal",
              animation: "slide_from_bottom",
            }} 
          />
          <Stack.Screen 
            name="viewClub" 
            options={{ 
              title: "Club Details",
              headerStyle: {
                ...commonHeaderStyle,
                backgroundColor: "#f0f9ff",
              },
              animation: "slide_from_right",
            }} 
          />
          <Stack.Screen 
            name="joinedClubs" 
            options={{ 
              title: "My Clubs",
              headerStyle: {
                ...commonHeaderStyle,
                backgroundColor: "#f0fdf4",
              },
              animation: "slide_from_right",
            }} 
          />
          
          {/* Event Related Screens */}
          <Stack.Screen 
            name="addEvent" 
            options={{ 
              title: "Create Event",
              headerStyle: {
                ...commonHeaderStyle,
                backgroundColor: "#fef2f2",
              },
              presentation: "modal",
              animation: "slide_from_bottom",
            }} 
          />
          <Stack.Screen 
            name="event" 
            options={{ 
              title: "Event Details",
              headerStyle: {
                ...commonHeaderStyle,
                backgroundColor: "#fdf4ff",
              },
              animation: "slide_from_right",
            }} 
          />
          
          {/* Profile Related Screens */}
          <Stack.Screen 
            name="visitProfile" 
            options={{ 
              title: "Profile",
              headerStyle: {
                ...commonHeaderStyle,
                backgroundColor: "#f1f5f9",
              },
              animation: "slide_from_right",
            }} 
          />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}