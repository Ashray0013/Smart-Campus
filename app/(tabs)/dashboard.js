import React, { useState, useEffect } from "react";
import { 
    View, 
    Text, 
    TouchableOpacity, 
    StyleSheet, 
    ScrollView, 
    ActivityIndicator, 
    TextInput, 
    FlatList,
    RefreshControl,
    Dimensions,
    KeyboardAvoidingView,
    StatusBar,
    Platform
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { auth, db } from ".././firebase";
import { doc, getDoc, collection, query, orderBy, startAt, endAt, limit, getDocs } from "firebase/firestore";
import { FontAwesome5, Ionicons } from "@expo/vector-icons";
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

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

export default function Dashboard() {
    const [user, setUser] = useState(null);
    const [userProfile, setUserProfile] = useState(null);
    const [search, setSearch] = useState("");
    const [searchResults, setSearchResults] = useState([]);
    const [searching, setSearching] = useState(false);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    useEffect(() => {
        const unsubscribe = auth.onAuthStateChanged(async (user) => {
            if (user) {
                setUser(user);
                await fetchUserProfile(user.uid);
            } else {
                router.replace("/login");
            }
            setLoading(false);
        });

        return unsubscribe;
    }, []);

    const fetchUserProfile = async (uid) => {
        try {
            const userDoc = await getDoc(doc(db, "users", uid));
            if (userDoc.exists()) {
                setUserProfile(userDoc.data());
            }
        } catch (error) {
            console.error("Error fetching user profile:", error);
        }
    };

    const handleSearch = async (text) => {
        setSearch(text);
        if (text.length >= 2) {
            setSearching(true);
            try {
                const usersRef = collection(db, "users");
                const q = query(
                    usersRef,
                    orderBy("firstName"),
                    startAt(text),
                    endAt(text + "\uf8ff"),
                    limit(10)
                );
                const snapshot = await getDocs(q);
                const results = [];
                snapshot.forEach((doc) => {
                    results.push({ id: doc.id, ...doc.data() });
                });
                setSearchResults(results);
            } catch (error) {
                console.error("Error searching users:", error);
            } finally {
                setSearching(false);
            }
        } else {
            setSearchResults([]);
        }
    };

    const handleLogout = async () => {
        try {
            await auth.signOut();
            router.replace("/login");
        } catch (error) {
            console.error("Error signing out:", error);
        }
    };

    const handleRefresh = async () => {
        setRefreshing(true);
        try {
            if (user) {
                await fetchUserProfile(user.uid);
            }
        } catch (error) {
            console.error("Error refreshing dashboard:", error);
        } finally {
            setRefreshing(false);
        }
    };

    const onRefresh = async () => {
        setRefreshing(true);
        if (user) {
            await fetchUserProfile(user.uid);
        }
        setRefreshing(false);
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.loadingContainer}>
                <StatusBar barStyle="light-content" backgroundColor={colors.background} />
                <View style={styles.centered}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={styles.loadingText}>Loading dashboard...</Text>
                </View>
            </SafeAreaView>
        );
    }

    const quickActions = [
        {
            title: "Explore Clubs",
            description: "Find and join new communities",
            icon: "users",
            color: colors.primary,
            bgColor: '#331f4c',
            onPress: () => router.push("/clubs")
        },
        {
            title: "Edit Profile",
            description: "Update your information",
            icon: "user-edit",
            color: colors.accentGreen,
            bgColor: '#1c3433',
            onPress: () => router.push("/profile")
        },
        {
            title: "Create Club",
            description: "Start a new community",
            icon: "plus-circle",
            color: colors.secondary,
            bgColor: '#16323c',
            onPress: () => router.push("/createClub")
        },
        {
            title: "My Projects",
            description: "View your work",
            icon: "briefcase",
            color: colors.primary,
            bgColor: '#3c2c5c',
            onPress: () => router.push("/profile")
        }
    ];

    return (
        <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <StatusBar barStyle="light-content" backgroundColor={colors.background} />
            <ScrollView 
                contentContainerStyle={styles.scrollContainer}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        colors={[colors.primary]}
                        tintColor={colors.primary}
                        progressBackgroundColor={colors.surface}
                    />
                }
            >
                {/* Header with LinearGradient */}
                <LinearGradient
                    colors={[colors.gradientStart, colors.gradientEnd]}
                    style={styles.header}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <SafeAreaView>
                        <View style={styles.headerTopBar}>
                            <Text style={styles.welcomeTitle}>
                                Welcome back, {userProfile?.firstName || "User"}!
                            </Text>
                            <View style={styles.headerButtons}>
                                <TouchableOpacity 
                                    onPress={handleRefresh} 
                                    style={styles.refreshButton}
                                    disabled={refreshing}
                                >
                                    {refreshing ? (
                                        <ActivityIndicator size="small" color={colors.textPrimary} />
                                    ) : (
                                        <Ionicons name="refresh" size={20} color={colors.textPrimary} />
                                    )}
                                </TouchableOpacity>
                                <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
                                    <Ionicons name="log-out-outline" size={24} color={colors.textPrimary} />
                                </TouchableOpacity>
                            </View>
                        </View>
                        <Text style={styles.welcomeSubtitle}>
                            Discover new opportunities and connect with your community.
                        </Text>
                    </SafeAreaView>
                </LinearGradient>

                {/* Stats Section */}
                <View style={styles.statsContainer}>
                    <TouchableOpacity 
                        style={styles.statCard} 
                        onPress={() => router.push("/joinedClubs")}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.statNumber}>{userProfile?.joinedClubs?.length || 0}</Text>
                        <Text style={styles.statLabel}>Clubs Joined</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                        style={styles.statCard} 
                        onPress={() => router.push("/profile")}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.statNumber}>{userProfile?.projects?.length || 0}</Text>
                        <Text style={styles.statLabel}>Projects</Text>
                    </TouchableOpacity>
                    <TouchableOpacity 
                        style={styles.statCard} 
                        onPress={() => {}}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.statNumber}>{userProfile?.eventsAttended?.length || 0}</Text>
                        <Text style={styles.statLabel}>Events Attended</Text>
                    </TouchableOpacity>
                </View>

                {/* Quick Actions */}
                <Text style={styles.sectionTitle}>Quick Actions</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.actionsScrollView}>
                    {quickActions.map((action, index) => (
                        <TouchableOpacity
                            key={index}
                            style={styles.actionCard}
                            onPress={action.onPress}
                            activeOpacity={0.8}
                        >
                            <View style={[styles.actionIcon, { backgroundColor: action.bgColor }]}>
                                <FontAwesome5 name={action.icon} size={24} color={action.color} />
                            </View>
                            <Text style={styles.actionTitle}>{action.title}</Text>
                            <Text style={styles.actionDescription}>{action.description}</Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>

                {/* Search Section */}
                <Text style={styles.sectionTitle}>Search Users</Text>
                <View style={styles.searchContainer}>
                    <Ionicons name="search" size={20} color={colors.textSecondary} style={styles.searchIcon} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search for people..."
                        placeholderTextColor={colors.textSecondary}
                        value={search}
                        onChangeText={handleSearch}
                    />
                    {searching && <ActivityIndicator size="small" color={colors.primary} style={styles.searchIndicator} />}
                </View>
                
                {search.length >= 2 && (
                    <FlatList
                        data={searchResults}
                        keyExtractor={(item) => item.id}
                        renderItem={({ item }) => (
                            <TouchableOpacity
                                style={styles.userResult}
                                onPress={() => router.push({ pathname: "/visitProfile", params: { userId: item.id } })}
                                activeOpacity={0.7}
                            >
                                <View style={styles.userAvatar}>
                                    <Text style={styles.userInitials}>
                                        {item.firstName?.[0]}{item.lastName?.[0]}
                                    </Text>
                                </View>
                                <View style={styles.userInfo}>
                                    <Text style={styles.userName}>
                                        {item.firstName} {item.lastName}
                                    </Text>
                                    <Text style={styles.userEmail}>{item.email}</Text>
                                </View>
                            </TouchableOpacity>
                        )}
                        ListEmptyComponent={
                            !searching && (
                                <View style={styles.emptyResults}>
                                    <Ionicons name="people-outline" size={32} color={colors.textSecondary} />
                                    <Text style={styles.emptyResultsText}>No users found.</Text>
                                </View>
                            )
                        }
                        scrollEnabled={false}
                    />
                )}
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    loadingContainer: {
        flex: 1,
        backgroundColor: colors.background,
        justifyContent: 'center',
        alignItems: 'center',
    },
    centered: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    loadingText: {
        marginTop: 16,
        fontSize: 16,
        color: colors.textPrimary,
        fontWeight: '500',
    },
    header: {
        paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight + 20 : 20,
        paddingBottom: 40,
        paddingHorizontal: 24,
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
        marginBottom: 20,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.2,
        shadowRadius: 10,
        elevation: 10,
    },
    headerTopBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    welcomeTitle: {
        fontSize: 28,
        fontWeight: "700",
        color: colors.textPrimary,
        flex: 1,
    },
    welcomeSubtitle: {
        fontSize: 16,
        color: colors.textPrimary,
        fontWeight: '400',
        opacity: 0.9,
    },
    headerButtons: {
        flexDirection: "row",
        alignItems: "center",
    },
    refreshButton: {
        padding: 8,
        marginRight: 8,
    },
    logoutButton: {
        padding: 8,
    },
    statsContainer: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginHorizontal: 16,
        marginTop: -60, // Overlap with header
        marginBottom: 24,
        zIndex: 1,
    },
    statCard: {
        backgroundColor: colors.card,
        borderRadius: 20,
        padding: 20,
        width: (width - 48) / 3, // Adjust for margins
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 6,
    },
    statNumber: {
        fontSize: 24,
        fontWeight: "800",
        color: colors.textPrimary,
        marginBottom: 4,
    },
    statLabel: {
        fontSize: 12,
        color: colors.textSecondary,
        textAlign: "center",
        fontWeight: '500',
    },
    scrollContainer: {
        flexGrow: 1,
        paddingBottom: 24,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: colors.textPrimary,
        marginLeft: 24,
        marginBottom: 16,
    },
    actionsScrollView: {
        paddingHorizontal: 16,
        paddingBottom: 24,
    },
    actionCard: {
        backgroundColor: colors.card,
        borderRadius: 20,
        padding: 20,
        width: width * 0.4,
        marginHorizontal: 8,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 6,
    },
    actionIcon: {
        width: 50,
        height: 50,
        borderRadius: 12,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 12,
    },
    actionTitle: {
        fontSize: 16,
        fontWeight: "700",
        color: colors.textPrimary,
        marginBottom: 4,
    },
    actionDescription: {
        fontSize: 12,
        color: colors.textSecondary,
        fontWeight: '400',
    },
    searchContainer: {
        backgroundColor: colors.surface,
        borderRadius: 16,
        marginHorizontal: 24,
        paddingHorizontal: 16,
        paddingVertical: 12,
        marginBottom: 16,
        flexDirection: "row",
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 6,
    },
    searchIcon: {
        marginRight: 12,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        color: colors.textPrimary,
        fontWeight: '500',
    },
    searchIndicator: {
        marginLeft: 8,
    },
    userResult: {
        backgroundColor: colors.card,
        borderRadius: 16,
        marginHorizontal: 24,
        padding: 16,
        marginBottom: 8,
        flexDirection: "row",
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 4,
    },
    userAvatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: colors.divider,
        alignItems: "center",
        justifyContent: "center",
        marginRight: 12,
    },
    userInitials: {
        color: colors.primary,
        fontSize: 18,
        fontWeight: "700",
    },
    userInfo: {
        flex: 1,
    },
    userName: {
        fontSize: 16,
        fontWeight: "600",
        color: colors.textPrimary,
        marginBottom: 2,
    },
    userEmail: {
        fontSize: 14,
        color: colors.textSecondary,
    },
    emptyResults: {
        backgroundColor: colors.card,
        borderRadius: 16,
        marginHorizontal: 24,
        padding: 24,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 16,
    },
    emptyResultsText: {
        fontSize: 14,
        color: colors.textSecondary,
        marginTop: 8,
        fontWeight: '500',
    },
});