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
    // Hide the splash screen after the initial render
    SplashScreen.hideAsync();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {/* Set a consistent status bar style for the entire app */}
        <StatusBar 
          barStyle="light-content" 
          backgroundColor="transparent" 
          translucent={true}
        />
        <Stack
          screenOptions={{
            headerShown: false, // This removes the header from all screens
            animation: Platform.OS === "ios" ? "slide_from_right" : "fade",
            animationDuration: 300,
            gestureEnabled: true,
            gestureDirection: "horizontal",
          }}
        >
          {/* Main App Screens */}
          <Stack.Screen 
            name="index" 
            options={{ 
              animation: "fade",
            }} 
          />
          
          {/* Authentication Flow */}
          <Stack.Screen 
            name="login" 
            options={{ 
              animation: "slide_from_bottom",
              presentation: "modal",
            }} 
          />
          <Stack.Screen 
            name="signup" 
            options={{ 
              animation: "slide_from_bottom",
              presentation: "modal",
            }} 
          />
          
          {/* Tab Navigation Screens */}
          <Stack.Screen 
            name="(tabs)" 
            options={{ 
              animation: "fade",
            }} 
          />
          
          {/* Clubs & Events Screens */}
          <Stack.Screen name="clubs" />
          <Stack.Screen name="createClub" />
          <Stack.Screen name="viewClub" />
          <Stack.Screen name="joinedClubs" />
          <Stack.Screen name="addEvent" />
          <Stack.Screen name="event" />
          
          {/* User Profile Screens */}
          <Stack.Screen name="visitProfile" />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}