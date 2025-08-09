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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { auth, db } from "./firebase";
import { doc, getDoc, collection, getDocs } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";

const { width } = Dimensions.get('window');

export default function Clubs() {
    const [clubs, setClubs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [searchTerm, setSearchTerm] = useState("");
    const [userMemberships, setUserMemberships] = useState(new Map());

    const fetchClubs = async (isRefresh = false) => {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }
            
            const clubsRef = collection(db, "clubs");
            const clubsSnapshot = await getDocs(clubsRef);
            const clubsData = [];
            
            clubsSnapshot.forEach((doc) => {
                clubsData.push({ id: doc.id, ...doc.data() });
            });
            
            setClubs(clubsData);

            // Fetch user memberships if logged in
            const user = auth.currentUser;
            if (user) {
                const userDoc = await getDoc(doc(db, "users", user.uid));
                if (userDoc.exists()) {
                    const joinedClubs = userDoc.data().joinedClubs;
                    if (joinedClubs) {
                        // Convert object entries to a Map if joinedClubs is stored as a plain object.
                        setUserMemberships(new Map(Object.entries(joinedClubs)));
                        //console.log("User memberships loaded:", joinedClubs);
                    } else {
                        setUserMemberships(new Map());
                    }
                        
                }
            }
        } catch (error) {
            console.error("Error loading clubs:", error);
            Alert.alert("Error", "Failed to load clubs");
        } finally {
            if (isRefresh) {
                setRefreshing(false);
            } else {
                setLoading(false);
            }
        }
    };

    useEffect(() => {
        fetchClubs();
    }, []);

    useFocusEffect(
        React.useCallback(() => {
            fetchClubs();
        }, [])
    );

    const handleviewClub = (clubId) => {
        router.push(`/viewClub?clubId=${clubId}`);
    };

    const onRefresh = React.useCallback(() => {
        fetchClubs(true);
    }, []);

    const filteredClubs = clubs.filter(club => {
        const searchLower = searchTerm.toLowerCase();
        return (
            (club.clubName && club.clubName.toLowerCase().includes(searchLower)) ||
            (club.clubDescription && club.clubDescription.toLowerCase().includes(searchLower)) ||
            (club.clubCategory && club.clubCategory.toLowerCase().includes(searchLower))
        );
    });

    const isUserAdmin = userMemberships.has(membership => membership.designation === "coordinator");

    const renderClubItem = ({ item }) => {
        const isJoined = Array.from(userMemberships.values()).some(m => m.clubId === item.id);
        const clubName =  item.clubName || "Unnamed Club";
        const memberCount = item.clubMembers.members?.length || 0;
        const eventCount = item.clubEvents?.length || 0;
        
        return (
            <TouchableOpacity 
                style={styles.clubItem}
                onPress={() =>handleviewClub(item.id)}
                activeOpacity={0.8}
            >
                <View style={styles.clubAvatar}>
                    <Text style={styles.clubAvatarText}>
                        {clubName.charAt(0).toUpperCase()}
                    </Text>
                </View>
                
                <View style={styles.clubContent}>
                    <View style={styles.clubHeader}>
                        <Text style={styles.clubName} numberOfLines={1}>{clubName}</Text>
                        {isJoined && (
                            <View style={styles.joinedBadge}>
                                <Text style={styles.joinedText}>Joined</Text>
                            </View>
                        )}
                    </View>
                    
                    {(item.description || item.clubDescription) && (
                        <Text style={styles.clubDescription} numberOfLines={2}>
                            {item.description || item.clubDescription}
                        </Text>
                    )}
                    
                    <View style={styles.clubFooter}>
                        {item.clubCategory && (
                            <View style={styles.categoryBadge}>
                                <Text style={styles.categoryText}>{item.clubCategory}</Text>
                            </View>
                        )}
                        
                        <View style={styles.clubStats}>
                            <View style={styles.statItem}>
                                <Ionicons name="people" size={14} color="#64748b" />
                                <Text style={styles.statText}>{memberCount}</Text>
                            </View>
                            <View style={styles.statItem}>
                                <Ionicons name="calendar" size={14} color="#64748b" />
                                <Text style={styles.statText}>{eventCount || 0}</Text>
                            </View>
                        </View>
                    </View>
                </View>
            </TouchableOpacity>
        );
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.centered}>
                    <ActivityIndicator size="large" color="#6366f1" />
                    <Text style={styles.loadingText}>Loading clubs...</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <KeyboardAvoidingView style={styles.container} behavior="padding">
            <SafeAreaView style={styles.container}>
            <ScrollView 
                contentContainerStyle={styles.scrollContainer}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        colors={["#6366f1"]}
                        tintColor="#6366f1"
                    />
                }
                showsVerticalScrollIndicator={false}
            >
                {/* Header */}
                <View style={styles.header}>
                    <Text style={styles.title}>Clubs</Text>
                    <Text style={styles.subtitle}>Find communities to join</Text>
                </View>

                {/* Search */}
                <View style={styles.searchContainer}>
                    <Ionicons name="search" size={20} color="#9ca3af" style={styles.searchIcon} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search clubs..."
                        placeholderTextColor="#9ca3af"
                        value={searchTerm}
                        onChangeText={setSearchTerm}
                    />
                </View>

                {/* Create Club Button */}
                {1 && (
                    <TouchableOpacity 
                        style={styles.createButton}
                        onPress={() => router.push("/createClub")}
                        activeOpacity={0.8}
                    >
                        <Ionicons name="add" size={20} color="white" />
                        <Text style={styles.createButtonText}>Create Club</Text>
                    </TouchableOpacity>
                )}

                {/* Clubs List */}
                {filteredClubs.length > 0 ? (
                    <FlatList
                        data={filteredClubs}
                        renderItem={renderClubItem}
                        keyExtractor={item => item.id}
                        scrollEnabled={false}
                        contentContainerStyle={styles.listContainer}
                    />
                ) : (
                    <View style={styles.emptyState}>
                        <Ionicons name="people-outline" size={48} color="#cbd5e1" />
                        <Text style={styles.emptyStateTitle}>No clubs found</Text>
                        <Text style={styles.emptyStateText}>
                            {searchTerm ? "Try a different search" : "No clubs available yet"}
                        </Text>
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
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
    header: {
        marginBottom: 16,
    },
    title: {
        fontSize: 28,
        fontWeight: "700",
        color: "#1e293b",
    },
    subtitle: {
        fontSize: 16,
        color: "#64748b",
        marginTop: 4,
    },
    searchContainer: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "white",
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 12,
        marginBottom: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
        elevation: 1,
    },
    searchIcon: {
        marginRight: 12,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        color: "#1e293b",
    },
    createButton: {
        backgroundColor: "#6366f1",
        borderRadius: 12,
        padding: 16,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 16,
    },
    createButtonText: {
        color: "white",
        fontWeight: "600",
        fontSize: 16,
        marginLeft: 8,
    },
    listContainer: {
        paddingBottom: 16,
    },
    clubItem: {
        backgroundColor: "white",
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        flexDirection: "row",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
        elevation: 1,
    },
    clubAvatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
        marginRight: 16,
    },
    clubAvatarText: {
        color: "white",
        fontSize: 20,
        fontWeight: "bold",
    },
    clubContent: {
        flex: 1,
    },
    clubHeader: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 8,
    },
    clubName: {
        fontSize: 16,
        fontWeight: "600",
        color: "#1e293b",
        flex: 1,
    },
    joinedBadge: {
        backgroundColor: "#d1fae5",
        borderRadius: 12,
        paddingHorizontal: 8,
        paddingVertical: 4,
        marginLeft: 8,
    },
    joinedText: {
        fontSize: 12,
        color: "#065f46",
        fontWeight: "500",
    },
    clubDescription: {
        fontSize: 14,
        color: "#64748b",
        lineHeight: 20,
        marginBottom: 12,
    },
    clubFooter: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    categoryBadge: {
        backgroundColor: "#e2e8f0",
        borderRadius: 12,
        paddingHorizontal: 8,
        paddingVertical: 4,
    },
    categoryText: {
        fontSize: 12,
        color: "#475569",
        fontWeight: "500",
    },
    clubStats: {
        flexDirection: "row",
    },
    statItem: {
        flexDirection: "row",
        alignItems: "center",
        marginLeft: 12,
    },
    statText: {
        fontSize: 12,
        color: "#64748b",
        marginLeft: 4,
    },
    emptyState: {
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 48,
    },
    emptyStateTitle: {
        fontSize: 18,
        fontWeight: "600",
        color: "#1e293b",
        marginTop: 16,
    },
    emptyStateText: {
        fontSize: 14,
        color: "#64748b",
        marginTop: 4,
        textAlign: "center",
    },
});