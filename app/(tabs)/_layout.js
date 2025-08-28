import { Tabs } from "expo-router";
import { Platform, StyleSheet, View } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from 'expo-haptics';
import { useCallback } from "react";
import { SafeAreaView } from "react-native-safe-area-context";

// --- Dark Theme Color Palette ---
const colors = {
    background: '#121212',
    surface: '#1E1E1E',
    card: '#2c2c2c',
    primary: '#BB86FC',
    primaryVariant: '#3700B3',
    secondary: '#03DAC6',
    textPrimary: '#E0E0E0',
    textSecondary: '#A0A0A0',
    divider: '#3a3a3a',
    accentBlue: '#4CAF50',
    accentGreen: '#03DAC6',
    accentRed: '#EF5350',
    gradientStart: '#BB86FC',
    gradientEnd: '#6200EE',
};

export default function TabsLayout() {
    const handleTabPress = useCallback(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, []);

    return (
        <SafeAreaView style={styles.safeArea}> 
            <Tabs
                screenOptions={{
                    headerShown: false,
                    tabBarStyle: {
                        backgroundColor: colors.surface, // Use theme surface color
                        borderTopWidth: 0,
                        height: Platform.OS === "ios" ? 85 : 70,
                        elevation: 8,
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: -2 },
                        shadowOpacity: 0.2, // Increased for better visibility on dark theme
                        shadowRadius: 8,
                    },
                    tabBarActiveTintColor: colors.primary, // Use theme primary color
                    tabBarInactiveTintColor: colors.textSecondary, // Use theme secondary text color
                    tabBarLabelStyle: {
                        fontSize: 12,
                        fontWeight: "600",
                        marginBottom: Platform.OS === "ios" ? 0 : 5,
                        marginTop: Platform.OS === "ios" ? 0 : 5,
                        textTransform: "capitalize",
                    },
                    tabBarItemStyle: {
                        paddingVertical: 8,
                    },
                }}
            >
                <Tabs.Screen
                    name="dashboard"
                    options={{
                        title: "Home",
                        tabBarIcon: ({ color, focused }) => (
                            <Ionicons 
                                name={focused ? "home" : "home-outline"} 
                                size={24} 
                                color={color} 
                            />
                        ),
                        tabBarOnPress: ({ navigation, defaultHandler }) => {
                            handleTabPress();
                            defaultHandler();
                        }
                    }}
                />
                <Tabs.Screen
                    name="explore"
                    options={{
                        title: "Explore",
                        tabBarIcon: ({ color, focused }) => (
                            <MaterialCommunityIcons 
                                name={focused ? "compass" : "compass-outline"} 
                                size={24} 
                                color={color} 
                            />
                        ),
                        tabBarOnPress: ({ navigation, defaultHandler }) => {
                            handleTabPress();
                            defaultHandler();
                        }
                    }}
                />
                <Tabs.Screen
                    name="communities"
                    options={{
                        title: "Communities",
                        tabBarIcon: ({ color }) => (
                            <Ionicons name="people" size={24} color={color} />
                        ),
                        tabBarOnPress: ({ navigation, defaultHandler }) => {
                            handleTabPress();
                            defaultHandler();
                        }
                    }}
                />
                <Tabs.Screen
                    name="profile"
                    options={{
                        title: "Profile",
                        tabBarIcon: ({ color, focused }) => (
                            <Ionicons 
                                name={focused ? "person" : "person-outline"} 
                                size={20} 
                                color={color} 
                            />
                        ),
                        tabBarOnPress: ({ navigation, defaultHandler }) => {
                            handleTabPress();
                            defaultHandler();
                        }
                    }}
                />
            </Tabs>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: colors.background, // Ensure background matches the theme
    },
});