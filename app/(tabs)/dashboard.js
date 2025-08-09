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
  Dimensions ,
  KeyboardAvoidingView
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { auth, db } from ".././firebase";
import { doc, getDoc, collection, query, orderBy, startAt, endAt, limit, getDocs } from "firebase/firestore";
import { FontAwesome5, MaterialIcons, Feather, Ionicons } from "@expo/vector-icons";

const { width } = Dimensions.get('window');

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
        await fetchUserProfile(user.uid);
        setRefreshing(false);
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.centered}>
                    <ActivityIndicator size="large" color="#6366f1" />
                    <Text style={styles.loadingText}>Loading dashboard...</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <KeyboardAvoidingView style={styles.container} behavior="padding">
            <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={["#6366f1"]}
                tintColor="#6366f1"
            />
            <ScrollView 
                contentContainerStyle={styles.scrollContainer}
                showsVerticalScrollIndicator={false}
            >
                {/* Welcome Banner */}
                <View style={styles.welcomeBanner}>
                    <View style={styles.welcomeHeader}>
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
                                    <ActivityIndicator size="small" color="white" />
                                ) : (
                                    <Feather name="refresh-cw" size={20} color="white" />
                                )}
                            </TouchableOpacity>
                            <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
                                <Feather name="log-out" size={20} color="white" />
                            </TouchableOpacity>
                        </View>
                    </View>
                    <Text style={styles.welcomeSubtitle}>
                        Discover new opportunities and connect with your community
                    </Text>
                    
                    <View style={styles.statsContainer}>
                        <View style={styles.statCard}>
                            <TouchableOpacity onPress={() => router.push("/joinedClubs")}>
                                <View style={styles.statCardContent}>
                                    <Text style={styles.statNumber}>{userProfile?.joinedClubs?.length || 0}</Text>
                                    <Text style={styles.statLabel}>Clubs Joined</Text>
                                </View>
                            </TouchableOpacity>
                        </View>
                        <View style={styles.statCard}>
                            <TouchableOpacity onPress={() => router.push("/profile")}>
                                <View style={styles.statCardContent}>
                                    <Text style={styles.statNumber}>{userProfile?.projects?.length || 0}</Text>
                                    <Text style={styles.statLabel}>Projects</Text>
                                </View>
                            </TouchableOpacity>
                        </View>
                        <View style={styles.statCard}>
                            <Text style={styles.statNumber}>{userProfile?.eventsAttended?.length || 0}</Text>
                            <Text style={styles.statLabel}>Events Attended</Text>
                        </View>
                    </View>
                </View>

                {/* Quick Actions */}
                <Text style={styles.sectionTitle}>Quick Actions</Text>
                <View style={styles.actionsGrid}>
                    <TouchableOpacity 
                        style={styles.actionCard}
                        onPress={() => router.push("/clubs")}
                        activeOpacity={0.8}
                    >
                        <View style={[styles.actionIcon, { backgroundColor: '#e0e7ff' }]}>
                            <FontAwesome5 name="users" size={24} color="#6366f1" />
                        </View>
                        <Text style={styles.actionTitle}>Explore Clubs</Text>
                        <Text style={styles.actionDescription}>Find and join new communities</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                        style={styles.actionCard}
                        onPress={() => router.push("/profile")}
                        activeOpacity={0.8}
                    >
                        <View style={[styles.actionIcon, { backgroundColor: '#d1fae5' }]}>
                            <FontAwesome5 name="user-edit" size={24} color="#10b981" />
                        </View>
                        <Text style={styles.actionTitle}>Edit Profile</Text>
                        <Text style={styles.actionDescription}>Update your information</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                        style={styles.actionCard}
                        onPress={() => router.push("/createClub")}
                        activeOpacity={0.8}
                    >
                        <View style={[styles.actionIcon, { backgroundColor: '#fef3c7' }]}>
                            <FontAwesome5 name="plus-circle" size={24} color="#f59e0b" />
                        </View>
                        <Text style={styles.actionTitle}>Create Club</Text>
                        <Text style={styles.actionDescription}>Start a new community</Text>
                    </TouchableOpacity>

                    <TouchableOpacity 
                        style={styles.actionCard}
                        onPress={() => router.push("/profile")}
                        activeOpacity={0.8}
                    >
                        <View style={[styles.actionIcon, { backgroundColor: '#ede9fe' }]}>
                            <FontAwesome5 name="briefcase" size={24} color="#8b5cf6" />
                        </View>
                        <Text style={styles.actionTitle}>My Projects</Text>
                        <Text style={styles.actionDescription}>View your work</Text>
                    </TouchableOpacity>
                </View>

                {/* Search Section */}
                <Text style={styles.sectionTitle}>Search Users</Text>
                <View style={styles.searchContainer}>
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search users by name..."
                        placeholderTextColor="#9ca3af"
                        value={search}
                        onChangeText={handleSearch}
                    />
                    {searching && <ActivityIndicator size="small" color="#6366f1" style={styles.searchIndicator} />}
                </View>
                
                {search.length >= 2 && (
                    <FlatList
                        data={searchResults}
                        keyExtractor={(item) => item.id}
                        renderItem={({ item }) => (
                            <TouchableOpacity
                                style={styles.userResult}
                                onPress={() => router.push({ pathname: "/profile", params: { userId: item.id } })}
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
                                    <Ionicons name="search-outline" size={24} color="#94a3b8" />
                                    <Text style={styles.emptyResultsText}>No users found</Text>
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
        backgroundColor: "#f8fafc",
    },
    scrollContainer: {
        padding: 16,
        paddingBottom: 24,
    },
    centered: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    loadingText: {
        marginTop: 16,
        fontSize: 16,
        color: "#64748b",
    },
    statCardContent:{
        alignItems: "center",
    },
    welcomeBanner: {
        backgroundColor: "#6366f1",
        borderRadius: 12,
        padding: 20,
        marginBottom: 24,
    },
    welcomeHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 8,
    },
    welcomeTitle: {
        fontSize: 24,
        fontWeight: "600",
        color: "white",
    },
    welcomeSubtitle: {
        fontSize: 16,
        color: "#e0e7ff",
        marginBottom: 24,
    },
    statsContainer: {
        flexDirection: "row",
        justifyContent: "space-between",
    },
    statCard: {
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        borderRadius: 8,
        padding: 16,
        width: '30%',
        alignItems: 'center',
        justifyContent: 'center',
    },
    statNumber: {
        fontSize: 20,
        fontWeight: "bold",
        color: "white",
        marginBottom: 4,
    },
    statLabel: {
        fontSize: 12,
        color: "#e0e7ff",
        textAlign: "center",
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
    sectionTitle: {
        fontSize: 18,
        fontWeight: "600",
        color: "#1e293b",
        marginBottom: 16,
    },
    actionsGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        marginBottom: 24,
    },
    actionCard: {
        backgroundColor: "white",
        borderRadius: 12,
        padding: 16,
        width: '48%',
        marginBottom: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
    },
    actionIcon: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 12,
    },
    actionTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#1e293b",
        marginBottom: 4,
    },
    actionDescription: {
        fontSize: 14,
        color: "#64748b",
    },
    searchContainer: {
        backgroundColor: "white",
        borderRadius: 8,
        paddingHorizontal: 16,
        paddingVertical: 12,
        marginBottom: 16,
        flexDirection: "row",
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        color: "#1e293b",
    },
    searchIndicator: {
        marginLeft: 8,
    },
    userResult: {
        backgroundColor: "white",
        borderRadius: 8,
        padding: 16,
        marginBottom: 8,
        flexDirection: "row",
        alignItems: "center",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 1,
    },
    userAvatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
        marginRight: 12,
    },
    userInitials: {
        color: "white",
        fontSize: 16,
        fontWeight: "bold",
    },
    userInfo: {
        flex: 1,
    },
    userName: {
        fontSize: 16,
        fontWeight: "600",
        color: "#1e293b",
        marginBottom: 2,
    },
    userEmail: {
        fontSize: 14,
        color: "#64748b",
    },
    emptyResults: {
        backgroundColor: "white",
        borderRadius: 8,
        padding: 24,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 16,
    },
    emptyResultsText: {
        fontSize: 14,
        color: "#94a3b8",
        marginTop: 8,
    },
});