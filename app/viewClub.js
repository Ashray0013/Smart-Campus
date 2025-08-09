import React, { useState, useEffect } from "react";
import { 
    View, 
    Text, 
    TouchableOpacity, 
    StyleSheet, 
    ScrollView, 
    ActivityIndicator,
    FlatList,
    Alert
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { auth, db } from "./firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";

export default function ViewClub() {
    const { clubId } = useLocalSearchParams();

    const [club, setClub] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isUserAdmin, setIsUserAdmin] = useState(false);
    const [isMember, setIsMember] = useState(false);

    const fetchClubDetails = async () => {
        try {
            if (!clubId) {
                setError("Club ID is required");
                return;
            }
            setLoading(true);
            const clubDoc = await getDoc(doc(db, "clubs", clubId));
            if (clubDoc.exists()) {
                const data = clubDoc.data();
                setClub(data);

                // Check user role if logged in
                const userId = auth.currentUser?.uid;
                if (userId) {
                    const userDoc = await getDoc(doc(db, "users", userId));
                    if (userDoc.exists()) {
                        const userData = userDoc.data();
                        setIsUserAdmin(userData.adminClubs?.includes(clubId));
                        setIsMember(userData.joinedClubs?.some(c => c.clubId === clubId));
                    }
                }
            } else {
                setError("Club not found");
            }
        } catch (err) {
            setError("Error fetching club details");
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchClubDetails();
    }, [clubId]);

    const handleEditClub = () => {
        router.push(`/createClub?clubId=${clubId}`);
    };

    const handleAddEvent = () => {
        router.push(`/addEvent?clubId=${clubId}`);
    };

    const handleJoinClub = async () => {
        if (!auth.currentUser) {
            router.push("/login");
            return;
        }
        try {
            const userId = auth.currentUser.uid;
            const userDocRef = doc(db, "users", userId);
            const clubDocRef = doc(db, "clubs", clubId);

            // Update user's joined clubs
            const userDoc = await getDoc(userDocRef);
            const joinedClubs = userDoc.exists() ? userDoc.data().joinedClubs || [] : [];
            const userData = userDoc.data();

            if (joinedClubs.some(c => c.clubId === clubId)) {
                Alert.alert("Already a member", "You are already a member of this club");
                return;
            }

            await updateDoc(userDocRef, {
                joinedClubs: [
                    ...joinedClubs,
                    {
                        clubId: clubId,
                        clubName: club.clubName,
                        designation: "Member",
                        joinedDate: new Date().toISOString()
                    }
                ]
            });

            // Update club members
            const currentMembers = club.clubMembers?.members || [];
            await updateDoc(clubDocRef, {
                clubMembers: {
                    ...club.clubMembers,
                    members: [
                        ...currentMembers,
                        {
                            id: userId,
                            name: userData.firstName+' '+userData.lastName || "New Member"
                        }
                    ]
                },
                totalMembers: (club.totalMembers || 0) + 1
            });

            Alert.alert("Success", `You've joined ${club.clubName}`);
            setIsMember(true);
            fetchClubDetails();
        } catch (error) {
            console.error("Error joining club:", error);
            Alert.alert("Error", "Failed to join club");
        }
    };

    const memberCount = club?.clubMembers?.members?.length || 0;
    const eventCount = club?.clubEvents?.length || 0;

    const handleLeaveClub = async () => {
        Alert.alert(
            "Leave Club",
            `Are you sure you want to leave ${club.clubName}?`,
            [
                {
                    text: "Cancel",
                    style: "cancel"
                },
                { 
                    text: "Leave", 
                    onPress: async () => {
                        try {
                            const userId = auth.currentUser?.uid;
                            if (!userId) return;
                            
                            const userDocRef = doc(db, "users", userId);
                            const clubDocRef = doc(db, "clubs", clubId);

                            // Remove from user's joined clubs
                            const userDoc = await getDoc(userDocRef);
                            const joinedClubs = userDoc.exists() ? userDoc.data().joinedClubs || [] : [];
                            const updatedClubs = joinedClubs.filter(c => c.clubId !== clubId);
                            
                            await updateDoc(userDocRef, {
                                joinedClubs: updatedClubs
                            });

                            // Remove from club members
                            const currentMembers = club.clubMembers?.members || [];
                            const updatedMembers = currentMembers.filter(m => m.id !== userId);
                            
                            await updateDoc(clubDocRef, {
                                clubMembers: {
                                    ...club.clubMembers,
                                    members: updatedMembers
                                },
                                totalMembers: (club.totalMembers || 1) - 1
                            });

                            Alert.alert("Success", `You've left ${club.clubName}`);
                            setIsMember(false);
                            fetchClubDetails();
                        } catch (error) {
                            console.error("Error leaving club:", error);
                            Alert.alert("Error", "Failed to leave club");
                        }
                    }
                }
            ]
        );
    };

    const renderMemberItem = ({ item, role }) => (
        <TouchableOpacity 
            style={styles.memberItem}
            onPress={() => router.push(`/visitProfile?userId=${item.id}`)}
            activeOpacity={0.8}
        >
            <View style={styles.memberAvatar}>
                <Text style={styles.memberInitials}>
                    {item.name.split(' ').map(n => n[0]).join('')}
                </Text>
            </View>
            <View style={styles.memberInfo}>
                <Text style={styles.memberName}>{item.name}</Text>
                <Text style={styles.memberRole}>{role}</Text>
            </View>
        </TouchableOpacity>
    );

    if (loading) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.centered}>
                    <ActivityIndicator size="large" color="#6366f1" />
                    <Text style={styles.loadingText}>Loading club details...</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (error) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.centered}>
                    <Ionicons name="alert-circle" size={48} color="#ef4444" />
                    <Text style={styles.errorText}>{error}</Text>
                    <TouchableOpacity 
                        style={styles.retryButton}
                        onPress={fetchClubDetails}
                    >
                        <Text style={styles.retryButtonText}>Try Again</Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <ScrollView 
                contentContainerStyle={styles.contentContainer}
                showsVerticalScrollIndicator={false}
            >
                {/* Club Header */}
                <View style={styles.clubHeader}>
                    <View style={styles.clubAvatar}>
                        <Text style={styles.clubInitials}>
                            {club.clubName.charAt(0)}
                        </Text>
                    </View>
                    <View style={styles.clubTitleContainer}>
                        <Text style={styles.clubName}>{club.clubName}</Text>
                        <Text style={styles.clubCategory}>{club.category || "General"}</Text>
                    </View>
                </View>

                {/* Club Stats */}
                <View style={styles.statsContainer}>
                    <View style={styles.statItem}>
                        <Ionicons name="people" size={20} color="#6366f1" />
                        <Text style={styles.statNumber}>{memberCount || 0}</Text>
                        <Text style={styles.statLabel}>Members</Text>
                    </View>
                    <View style={styles.statItem}>
                        <Ionicons name="calendar" size={20} color="#6366f1" />
                        <Text style={styles.statNumber}>{eventCount || 0}</Text>
                        <Text style={styles.statLabel}>Events</Text>
                    </View>
                    <View style={styles.statItem}>
                        <Ionicons name="trophy" size={20} color="#6366f1" />
                        <Text style={styles.statNumber}>{club.clubAchievements?.length || 0}</Text>
                        <Text style={styles.statLabel}>Achievements</Text>
                    </View>
                </View>

                {/* Club Description */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>About</Text>
                    <Text style={styles.clubDescription}>
                        {club.clubDescription || "No description available."}
                    </Text>
                </View>

                {/* Achievements */}
                {club.clubAchievements?.length > 0 && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Achievements</Text>
                        <View style={styles.achievementsList}>
                            {club.clubAchievements.map((achievement, index) => (
                                <View key={index} style={styles.achievementItem}>
                                    <Ionicons name="trophy" size={16} color="#f59e0b" />
                                    <Text style={styles.achievementText}>{achievement}</Text>
                                </View>
                            ))}
                        </View>
                    </View>
                )}

                {/* Events */}
                {club.clubEvents?.length > 0 && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Upcoming Events</Text>
                        <View style={styles.eventsList}>
                            {club.clubEvents.map((event, index) => (
                                <TouchableOpacity 
                                    key={index} 
                                    style={styles.eventItem}
                                    onPress={() => router.push(`/event?clubId=${clubId}&eventId=${event.id}`)}
                                >
                                    <View style={styles.eventDate}>
                                        <Text style={styles.eventDay}>{new Date(event.date).getDate()}</Text>
                                        <Text style={styles.eventMonth}>
                                            {new Date(event.date).toLocaleString('default', { month: 'short' })}
                                        </Text>
                                    </View>
                                    <View style={styles.eventDetails}>
                                        <Text style={styles.eventTitle}>{event.name}</Text>
                                        <Text style={styles.eventTime}>
                                            <Ionicons name="time" size={14} color="#64748b" />
                                            {event.time}
                                        </Text>
                                        <Text style={styles.eventLocation}>
                                            <Ionicons name="location" size={14} color="#64748b" />
                                            {event.venue}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>
                )}

                {/* Members */}
                {club.clubMembers && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Members</Text>
                        
                        {club.clubMembers.coordinators?.length > 0 && (
                            <>
                                <Text style={styles.memberGroupTitle}>Coordinators</Text>
                                <FlatList
                                    data={club.clubMembers.coordinators}
                                    renderItem={({ item }) => renderMemberItem({ item, role: "Coordinator" })}
                                    keyExtractor={(item, index) => index.toString()}
                                    scrollEnabled={false}
                                />
                            </>
                        )}
                        
                        {club.clubMembers.subcoordinators?.length > 0 && (
                            <>
                                <Text style={styles.memberGroupTitle}>Subcoordinators</Text>
                                <FlatList
                                    data={club.clubMembers.subcoordinators}
                                    renderItem={({ item }) => renderMemberItem({ item, role: "Subcoordinator" })}
                                    keyExtractor={(item, index) => index.toString()}
                                    scrollEnabled={false}
                                />
                            </>
                        )}
                        
                        {club.clubMembers.members?.length > 0 && (
                            <>
                                <Text style={styles.memberGroupTitle}>Members</Text>
                                <FlatList
                                    data={club.clubMembers.members}
                                    renderItem={({ item }) => renderMemberItem({ item, role: "Member" })}
                                    keyExtractor={(item, index) => index.toString()}
                                    scrollEnabled={false}
                                />
                            </>
                        )}
                    </View>
                )}

                {/* Action Buttons */}
                <View style={styles.actionsContainer}>
                    {isUserAdmin ? (
                        <>
                            <TouchableOpacity 
                                style={[styles.actionButton, styles.editButton]}
                                onPress={handleEditClub}
                            >
                                <Ionicons name="create-outline" size={20} color="white" />
                                <Text style={styles.actionButtonText}>Edit Club</Text>
                            </TouchableOpacity>
                            <TouchableOpacity 
                                style={[styles.actionButton, styles.addEventButton]}
                                onPress={()=> router.push(`/addEvent?clubId=${clubId}`)}
                            >
                                <Ionicons name="add-circle-outline" size={20} color="white" />
                                <Text style={styles.actionButtonText}>Add Event</Text>
                            </TouchableOpacity>
                        </>
                    ) : !isMember ? (
                        <TouchableOpacity 
                            style={[styles.actionButton, styles.joinButton]}
                            onPress={handleJoinClub}
                        >
                            <Ionicons name="person-add" size={20} color="white" />
                            <Text style={styles.actionButtonText}>Join Club</Text>
                        </TouchableOpacity>
                    ) : (
                        <>
                            <TouchableOpacity 
                                style={[styles.actionButton, styles.viewButton]}
                                onPress={() => router.push(`/clubs/${clubId}/chat`)}
                            >
                                <Ionicons name="chatbubbles" size={20} color="white" />
                                <Text style={styles.actionButtonText}>Club Chat</Text>
                            </TouchableOpacity>
                            <TouchableOpacity 
                                style={[styles.actionButton, styles.leaveButton]}
                                onPress={handleLeaveClub}
                            >
                                <Ionicons name="log-out" size={20} color="white" />
                                <Text style={styles.actionButtonText}>Leave Club</Text>
                            </TouchableOpacity>
                        </>
                    )}
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#f8fafc",
    },
    centered: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    loadingText: {
        marginTop: 16,
        fontSize: 16,
        color: "#64748b",
    },
    contentContainer: {
        padding: 16,
        paddingBottom: 32,
    },
    errorText: {
        fontSize: 18,
        color: "#ef4444",
        textAlign: "center",
        marginTop: 16,
    },
    retryButton: {
        marginTop: 20,
        backgroundColor: "#6366f1",
        paddingVertical: 12,
        paddingHorizontal: 24,
        borderRadius: 8,
    },
    retryButtonText: {
        color: "white",
        fontWeight: "600",
        fontSize: 16,
    },
    clubHeader: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 24,
    },
    clubAvatar: {
        width: 80,
        height: 80,
        borderRadius: 40,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
        marginRight: 16,
    },
    clubInitials: {
        color: "white",
        fontSize: 36,
        fontWeight: "bold",
    },
    clubTitleContainer: {
        flex: 1,
    },
    clubName: {
        fontSize: 24,
        fontWeight: "700",
        color: "#1e293b",
    },
    clubCategory: {
        fontSize: 16,
        color: "#64748b",
        marginTop: 4,
    },
    statsContainer: {
        flexDirection: "row",
        justifyContent: "space-between",
        backgroundColor: "white",
        borderRadius: 12,
        padding: 16,
        marginBottom: 24,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
    },
    statItem: {
        alignItems: "center",
    },
    statNumber: {
        fontSize: 20,
        fontWeight: "700",
        color: "#1e293b",
        marginTop: 4,
    },
    statLabel: {
        fontSize: 14,
        color: "#64748b",
        marginTop: 4,
    },
    section: {
        backgroundColor: "white",
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: "600",
        color: "#1e293b",
        marginBottom: 12,
    },
    clubDescription: {
        fontSize: 16,
        color: "#475569",
        lineHeight: 24,
    },
    achievementsList: {
        marginTop: 8,
    },
    achievementItem: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 8,
    },
    achievementText: {
        fontSize: 16,
        color: "#475569",
        marginLeft: 8,
    },
    eventsList: {
        marginTop: 8,
    },
    eventItem: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: "#f1f5f9",
    },
    eventDate: {
        backgroundColor: "#eef2ff",
        borderRadius: 8,
        padding: 8,
        width: 50,
        alignItems: "center",
        marginRight: 12,
    },
    eventDay: {
        fontSize: 20,
        fontWeight: "700",
        color: "#6366f1",
    },
    eventMonth: {
        fontSize: 12,
        color: "#6366f1",
        textTransform: "uppercase",
    },
    eventDetails: {
        flex: 1,
    },
    eventTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#1e293b",
        marginBottom: 4,
    },
    eventTime: {
        fontSize: 14,
        color: "#64748b",
        marginBottom: 2,
    },
    eventLocation: {
        fontSize: 14,
        color: "#64748b",
    },
    memberGroupTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#1e293b",
        marginTop: 12,
        marginBottom: 8,
    },
    memberItem: {
        flexDirection: "row",
        alignItems: "center",
        paddingVertical: 8,
    },
    memberAvatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "#e2e8f0",
        alignItems: "center",
        justifyContent: "center",
        marginRight: 12,
    },
    memberInitials: {
        color: "#475569",
        fontSize: 16,
        fontWeight: "bold",
    },
    memberInfo: {
        flex: 1,
    },
    memberName: {
        fontSize: 16,
        color: "#1e293b",
    },
    memberRole: {
        fontSize: 14,
        color: "#64748b",
    },
    actionsContainer: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 16,
    },
    actionButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 8,
        flex: 1,
        marginHorizontal: 4,
    },
    editButton: {
        backgroundColor: "#6366f1",
    },
    addEventButton: {
        backgroundColor: "#10b981",
    },
    joinButton: {
        backgroundColor: "#3b82f6",
    },
    viewButton: {
        backgroundColor: "#8b5cf6",
    },
    leaveButton: {
        backgroundColor: "#ef4444",
    },
    actionButtonText: {
        color: "white",
        fontWeight: "600",
        fontSize: 16,
        marginLeft: 8,
    },
});