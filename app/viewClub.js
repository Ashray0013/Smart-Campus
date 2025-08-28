import React, { useState, useEffect } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    ActivityIndicator,
    FlatList,
    Alert,
    StatusBar,
    Modal,
    TextInput
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { auth, db } from "./firebase";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { Ionicons, Feather } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { LinearGradient } from 'expo-linear-gradient';

export default function ViewClub() {
    const { clubId } = useLocalSearchParams();

    const [club, setClub] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [isUserAdmin, setIsUserAdmin] = useState(false);
    const [isMember, setIsMember] = useState(false);
    const [todaysEvents, setTodaysEvents] = useState([]);
    const [upcomingEvents, setUpcomingEvents] = useState([]);
    const [pastEvents, setPastEvents] = useState([]);
    const [showPasswordModal, setShowPasswordModal] = useState(false);
    const [clubPasswordInput, setClubPasswordInput] = useState('');
    const [posts, setPosts] = useState([]); // State for posts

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

                // Event categorization logic
                const now = new Date();
                const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

                const sortedEvents = data.clubEvents?.sort((a, b) => new Date(a.date) - new Date(b.date)) || [];
                const newTodaysEvents = [];
                const newUpcomingEvents = [];
                const newPastEvents = [];

                sortedEvents.forEach(event => {
                    const eventDate = new Date(event.date);
                    eventDate.setHours(0, 0, 0, 0);

                    if (eventDate.getTime() === today.getTime()) {
                        newTodaysEvents.push(event);
                    } else if (eventDate > today) {
                        newUpcomingEvents.push(event);
                    } else {
                        newPastEvents.push(event);
                    }
                });

                setTodaysEvents(newTodaysEvents);
                setUpcomingEvents(newUpcomingEvents);
                setPastEvents(newPastEvents);

                // User-related data
                const userId = auth.currentUser?.uid;
                if (userId) {
                    const coordinators = data.clubMembers?.coordinators || {};
                    const subcoordinators = data.clubMembers?.subcoordinators || {};
                    const members = data.clubMembers?.members || {};

                    const isCoordinator = coordinators[userId] !== undefined && coordinators[userId] !== null;
                    const isSubcoordinator = subcoordinators[userId] !== undefined && subcoordinators[userId] !== null;
                    const isRegularMember = members[userId] !== undefined && members[userId] !== null;

                    setIsUserAdmin(isCoordinator || isSubcoordinator);
                    setIsMember(isCoordinator || isSubcoordinator || isRegularMember);
                }

                // Assuming posts are part of the club data, or fetched separately
                // For this example, let's assume `data.clubPosts` exists
                setPosts(data.clubPosts || []);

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
    }, [clubId, auth.currentUser]);

    const handleEditClub = () => {
        router.push(`/createClub?clubId=${clubId}`);
    };

    const handleAddEvent = () => {
        router.push(`/addEvent?clubId=${clubId}`);
    };
    
    const handleCreatePost = () => {
        // Navigate to a new screen for creating a post
        router.push(`/createPost?clubId=${clubId}`);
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

            const userDoc = await getDoc(userDocRef);
            const joinedClubs = userDoc.exists() ? userDoc.data().joinedClubs || [] : [];
            const userData = userDoc.data();

            if (isMember) {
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

            const currentMembersMap = club.clubMembers?.members || {};
            await updateDoc(clubDocRef, {
                [`clubMembers.members.${userId}`]: {
                    id: userId,
                    name: userData.firstName + ' ' + userData.lastName || "New Member"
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
    
    const handleJoinAsAdmin = async () => {
        if (!clubPasswordInput) {
            Alert.alert("Error", "Please enter the password.");
            return;
        }

        if (clubPasswordInput !== club.clubPassword) {
            Alert.alert("Error", "Incorrect password.");
            return;
        }

        try {
            const userId = auth.currentUser.uid;
            const userDocRef = doc(db, "users", userId);
            const clubDocRef = doc(db, "clubs", clubId);

            const userDoc = await getDoc(userDocRef);
            const joinedClubs = userDoc.exists() ? userDoc.data().joinedClubs || [] : [];
            const userData = userDoc.data();

            if (!isUserAdmin) {
                await updateDoc(userDocRef, {
                    joinedClubs: [
                        ...joinedClubs.filter(c => c.clubId !== clubId),
                        {
                            clubId: clubId,
                            clubName: club.clubName,
                            designation: "Coordinator",
                            joinedDate: new Date().toISOString()
                        }
                    ]
                });
            }
            
            await updateDoc(clubDocRef, {
                [`clubMembers.coordinators.${userId}`]: {
                    id: userId,
                    name: userData.firstName + ' ' + userData.lastName || "New Coordinator"
                },
                [`clubMembers.members.${userId}`]: null,
                [`clubMembers.subcoordinators.${userId}`]: null,
                totalMembers: (club.totalMembers || 0) + (isMember ? 0 : 1)
            });

            Alert.alert("Success", `You are now a coordinator of ${club.clubName}.`);
            setShowPasswordModal(false);
            fetchClubDetails();
        } catch (error) {
            console.error("Error joining as admin:", error);
            Alert.alert("Error", "Failed to join as admin.");
        }
    };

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

                            const userDoc = await getDoc(userDocRef);
                            const joinedClubs = userDoc.exists() ? userDoc.data().joinedClubs || [] : [];
                            const updatedClubs = joinedClubs.filter(c => c.clubId !== clubId);

                            await updateDoc(userDocRef, {
                                joinedClubs: updatedClubs
                            });
                            
                            const updatedClubMembers = {
                                coordinators: { ...club.clubMembers?.coordinators },
                                subcoordinators: { ...club.clubMembers?.subcoordinators },
                                members: { ...club.clubMembers?.members }
                            };

                            if (updatedClubMembers.coordinators?.[userId]) {
                                delete updatedClubMembers.coordinators[userId];
                            }
                            if (updatedClubMembers.subcoordinators?.[userId]) {
                                delete updatedClubMembers.subcoordinators[userId];
                            }
                            if (updatedClubMembers.members?.[userId]) {
                                delete updatedClubMembers.members[userId];
                            }

                            await updateDoc(clubDocRef, {
                                clubMembers: updatedClubMembers,
                                totalMembers: Math.max((club.totalMembers || 1) - 1, 0)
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

    const renderMemberItem = ({ item, role }) => {
        if (!item) return null;
        
        const memberName = item?.name || "Unknown";
        const initials = memberName.split(' ').map(n => n[0]).join('');

        return (
            <TouchableOpacity
                key={`${item.id}-${role}`}
                style={styles.memberItem}
                onPress={() => router.push(`/visitProfile?userId=${item.id}`)}
                activeOpacity={0.8}
            >
                <View style={styles.memberAvatar}>
                    <Text style={styles.memberInitials}>
                        {initials}
                    </Text>
                </View>
                <View style={styles.memberInfo}>
                    <Text style={styles.memberName}>{memberName}</Text>
                    <Text style={styles.memberRole}>{role}</Text>
                </View>
            </TouchableOpacity>
        );
    };

    const renderEventItem = ({ item, isPast }) => {
        const eventDate = new Date(item.date);
        return (
            <TouchableOpacity
                key={item.id}
                style={[styles.eventItem, isPast && styles.pastEventItem]}
                onPress={() => router.push(`/event?clubId=${clubId}&eventId=${item.id}`)}
                activeOpacity={0.8}
            >
                <View style={styles.eventDate}>
                    <Text style={styles.eventDay}>{eventDate.getDate()}</Text>
                    <Text style={styles.eventMonth}>
                        {eventDate.toLocaleString('default', { month: 'short' })}
                    </Text>
                </View>
                <View style={styles.eventDetails}>
                    <Text style={styles.eventTitle}>{item.name}</Text>
                    <Text style={styles.eventTime}>
                        <Ionicons name="time" size={14} color="#94a3b8" /> {item.time}
                    </Text>
                    <Text style={styles.eventLocation}>
                        <Ionicons name="location-outline" size={14} color="#94a3b8" /> {item.venue}
                    </Text>
                </View>
            </TouchableOpacity>
        );
    };
    
    const renderPostItem = ({ item }) => {
        // A simple placeholder for a post item
        return (
            <View style={styles.postItem}>
                <View style={styles.postHeader}>
                    <Ionicons name="megaphone-outline" size={24} color="#60a5fa" />
                    <Text style={styles.postTitle}>{item.title}</Text>
                </View>
                <Text style={styles.postContent}>{item.content}</Text>
            </View>
        );
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.centered}>
                    <ActivityIndicator size="large" color="#60a5fa" />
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

    const coordinatorsArray = club?.clubMembers?.coordinators ? Object.values(club.clubMembers.coordinators).filter(Boolean) : [];
    const subcoordinatorsArray = club?.clubMembers?.subcoordinators ? Object.values(club.clubMembers.subcoordinators).filter(Boolean) : [];
    const membersArray = club?.clubMembers?.members ? Object.values(club.clubMembers.members).filter(Boolean) : [];
    const memberCount = (coordinatorsArray.length + subcoordinatorsArray.length + membersArray.length) || 0;
    const eventCount = club?.clubEvents?.length || 0;

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" />

            <LinearGradient
                colors={['#4f46e5', '#8b5cf6']}
                style={styles.header}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
            >
                <View style={styles.headerContent}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                        <Ionicons name="arrow-back" size={24} color="#ffffff" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Club Details</Text>
                </View>
            </LinearGradient>

            <ScrollView
                contentContainerStyle={styles.scrollContentContainer}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.mainClubCard}>
                    <View style={styles.clubAvatar}>
                        <Text style={styles.clubInitials}>
                            {club?.clubName.charAt(0)}
                        </Text>
                    </View>
                    <View style={styles.clubTitleContainer}>
                        <Text style={styles.clubName}>{club?.clubName}</Text>
                        <Text style={styles.clubCategory}>{club?.clubCategory || "General"}</Text>
                    </View>
                </View>
                
                <View style={styles.actionsContainer}>
                    {isUserAdmin ? (
                        <>
                            <TouchableOpacity
                                style={[styles.actionButton, styles.addEventButton, { flex: 0.5 }]}
                                onPress={handleAddEvent}
                            >
                                <Ionicons name="add-circle" size={20} color="white" />
                                <Text style={styles.actionButtonText}>Add Event</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.actionButton, styles.createPostButton, { flex: 0.5 }]}
                                onPress={handleCreatePost}
                            >
                                <Ionicons name="document-text-outline" size={20} color="white" />
                                <Text style={styles.actionButtonText}>Create Post</Text>
                            </TouchableOpacity>
                        </>
                    ) : !isMember ? (
                        <>
                            <TouchableOpacity
                                style={[styles.actionButton, styles.joinButton]}
                                onPress={handleJoinClub}
                            >
                                <Ionicons name="person-add" size={20} color="white" />
                                <Text style={styles.actionButtonText}>Join Club</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.actionButton, styles.joinAdminButton]}
                                onPress={() => setShowPasswordModal(true)}
                            >
                                <Ionicons name="shield-checkmark" size={20} color="white" />
                                <Text style={styles.actionButtonText}>Admin</Text>
                            </TouchableOpacity>
                        </>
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
                
                {isUserAdmin && (
                    <View style={styles.section}>
                        <View style={styles.adminButtonsContainer}>
                            <TouchableOpacity style={styles.adminButton} onPress={handleEditClub}>
                                <Feather name="edit" size={16} color="#60a5fa" />
                                <Text style={styles.adminButtonText}>Edit Club</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.adminButton} onPress={() => Alert.alert("Manage members")}>
                                <Feather name="users" size={16} color="#60a5fa" />
                                <Text style={styles.adminButtonText}>Manage Members</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                )}

                <View style={styles.statsContainer}>
                    <View style={styles.statItem}>
                        <Ionicons name="people" size={20} color="#60a5fa" />
                        <Text style={styles.statNumber}>{memberCount}</Text>
                        <Text style={styles.statLabel}>Members</Text>
                    </View>
                    <View style={styles.statItem}>
                        <Ionicons name="calendar" size={20} color="#60a5fa" />
                        <Text style={styles.statNumber}>{eventCount}</Text>
                        <Text style={styles.statLabel}>Events</Text>
                    </View>
                    <View style={styles.statItem}>
                        <Ionicons name="trophy" size={20} color="#60a5fa" />
                        <Text style={styles.statNumber}>{club?.clubAchievements?.length || 0}</Text>
                        <Text style={styles.statLabel}>Awards</Text>
                    </View>
                </View>

                {posts.length > 0 && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Club Posts</Text>
                        <FlatList
                            data={posts}
                            renderItem={renderPostItem}
                            keyExtractor={(item, index) => index.toString()}
                            showsVerticalScrollIndicator={false}
                            scrollEnabled={false}
                        />
                    </View>
                )}

                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>About</Text>
                    <Text style={styles.clubDescription}>
                        {club?.clubDescription || "No description available."}
                    </Text>
                </View>

                {club?.clubAchievements?.length > 0 && (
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

                {todaysEvents.length > 0 && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Today's Events</Text>
                        <FlatList
                            data={todaysEvents}
                            renderItem={({ item }) => renderEventItem({ item, isPast: false })}
                            keyExtractor={(item) => item.id}
                            scrollEnabled={false}
                        />
                    </View>
                )}

                {upcomingEvents.length > 0 && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Upcoming Events</Text>
                        <FlatList
                            data={upcomingEvents}
                            renderItem={({ item }) => renderEventItem({ item, isPast: false })}
                            keyExtractor={(item) => item.id}
                            scrollEnabled={false}
                        />
                    </View>
                )}

                {pastEvents.length > 0 && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Past Events</Text>
                        <FlatList
                            data={pastEvents}
                            renderItem={({ item }) => renderEventItem({ item, isPast: true })}
                            keyExtractor={(item) => item.id}
                            scrollEnabled={false}
                        />
                    </View>
                )}
                
                {(coordinatorsArray.length > 0 || subcoordinatorsArray.length > 0 || membersArray.length > 0) && (
                    <View style={styles.section}>
                        <Text style={styles.sectionTitle}>Members</Text>
                        {coordinatorsArray.length > 0 && (
                            <>
                                <Text style={styles.memberGroupTitle}>Coordinators</Text>
                                <FlatList
                                    data={coordinatorsArray}
                                    renderItem={({ item }) => renderMemberItem({ item, role: "Coordinator" })}
                                    keyExtractor={(item) => item.id}
                                    scrollEnabled={false}
                                />
                            </>
                        )}

                        {subcoordinatorsArray.length > 0 && (
                            <>
                                <Text style={styles.memberGroupTitle}>Subcoordinators</Text>
                                <FlatList
                                    data={subcoordinatorsArray}
                                    renderItem={({ item }) => renderMemberItem({ item, role: "Subcoordinator" })}
                                    keyExtractor={(item) => item.id}
                                    scrollEnabled={false}
                                />
                            </>
                        )}

                        {membersArray.length > 0 && (
                            <>
                                <Text style={styles.memberGroupTitle}>Members</Text>
                                <FlatList
                                    data={membersArray}
                                    renderItem={({ item }) => renderMemberItem({ item, role: "Member" })}
                                    keyExtractor={(item) => item.id}
                                    scrollEnabled={false}
                                />
                            </>
                        )}
                    </View>
                )}
            </ScrollView>
            
            <Modal
                animationType="fade"
                transparent={true}
                visible={showPasswordModal}
                onRequestClose={() => setShowPasswordModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Join as Coordinator</Text>
                        <Text style={styles.modalSubtitle}>Enter the club's admin password to join as a coordinator.</Text>
                        <TextInput
                            style={styles.modalInput}
                            placeholder="Enter password"
                            secureTextEntry
                            value={clubPasswordInput}
                            onChangeText={setClubPasswordInput}
                            placeholderTextColor="#6b7280"
                        />
                        <View style={styles.modalButtonContainer}>
                            <TouchableOpacity style={[styles.modalButton, styles.modalCancelButton]} onPress={() => setShowPasswordModal(false)}>
                                <Text style={styles.modalButtonText}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[styles.modalButton, styles.modalConfirmButton]} onPress={handleJoinAsAdmin}>
                                <Text style={styles.modalButtonText}>Confirm</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#0a0a0a",
    },
    centered: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
        backgroundColor: "#0a0a0a",
    },
    loadingText: {
        marginTop: 16,
        fontSize: 16,
        color: "#94a3b8",
    },
    scrollContentContainer: {
        paddingBottom: 32,
    },
    errorText: {
        fontSize: 18,
        color: "#f87171",
        textAlign: "center",
        marginTop: 16,
    },
    retryButton: {
        marginTop: 20,
        backgroundColor: "#60a5fa",
        paddingVertical: 12,
        paddingHorizontal: 24,
        borderRadius: 8,
    },
    retryButtonText: {
        color: "white",
        fontWeight: "600",
        fontSize: 16,
    },
    header: {
        paddingTop: 50,
        paddingBottom: 20,
        paddingHorizontal: 20,
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
        marginBottom: -50,
    },
    headerContent: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 20,
    },
    backButton: {
        marginRight: 10,
        padding: 8,
    },
    headerTitle: {
        fontSize: 22,
        fontWeight: "700",
        color: "#ffffff",
    },
    mainClubCard: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#1c1c1c",
        borderRadius: 20,
        padding: 24,
        marginHorizontal: 16,
        marginTop: 80,
        marginBottom: 24,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 5,
    },
    clubAvatar: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: "#333",
        alignItems: "center",
        justifyContent: "center",
        marginRight: 20,
    },
    clubInitials: {
        color: "#60a5fa",
        fontSize: 32,
        fontWeight: "bold",
    },
    clubTitleContainer: {
        flex: 1,
    },
    clubName: {
        fontSize: 24,
        fontWeight: "700",
        color: "#f5f5f5",
    },
    clubCategory: {
        fontSize: 14,
        color: "#a3a3a3",
        marginTop: 4,
    },
    statsContainer: {
        flexDirection: "row",
        justifyContent: "space-between",
        backgroundColor: "#1c1c1c",
        borderRadius: 16,
        padding: 20,
        marginHorizontal: 16,
        marginBottom: 24,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 3,
    },
    statItem: {
        alignItems: "center",
        flex: 1,
    },
    statNumber: {
        fontSize: 22,
        fontWeight: "700",
        color: "#f5f5f5",
        marginTop: 4,
    },
    statLabel: {
        fontSize: 14,
        color: "#94a3b8",
        marginTop: 4,
    },
    section: {
        backgroundColor: "#1c1c1c",
        borderRadius: 16,
        padding: 20,
        marginHorizontal: 16,
        marginBottom: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 3,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: "600",
        color: "#f5f5f5",
        marginBottom: 16,
    },
    clubDescription: {
        fontSize: 16,
        color: "#a3a3a3",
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
        color: "#a3a3a3",
        marginLeft: 10,
    },
    eventsList: {
        marginTop: 8,
    },
    eventItem: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#2a2a2a",
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
    },
    pastEventItem: {
        opacity: 0.6,
    },
    eventDate: {
        backgroundColor: "#333",
        borderRadius: 10,
        padding: 10,
        width: 60,
        alignItems: "center",
        marginRight: 16,
    },
    eventDay: {
        fontSize: 22,
        fontWeight: "700",
        color: "#60a5fa",
    },
    eventMonth: {
        fontSize: 12,
        color: "#94a3b8",
        textTransform: "uppercase",
    },
    eventDetails: {
        flex: 1,
    },
    eventTitle: {
        fontSize: 18,
        fontWeight: "600",
        color: "#f5f5f5",
        marginBottom: 4,
    },
    eventTime: {
        fontSize: 14,
        color: "#94a3b8",
        marginBottom: 2,
    },
    eventLocation: {
        fontSize: 14,
        color: "#94a3b8",
    },
    memberGroupTitle: {
        fontSize: 18,
        fontWeight: "600",
        color: "#f5f5f5",
        marginTop: 12,
        marginBottom: 8,
    },
    memberItem: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#2a2a2a",
        borderRadius: 12,
        paddingVertical: 12,
        paddingHorizontal: 16,
        marginBottom: 8,
    },
    memberAvatar: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "#333",
        alignItems: "center",
        justifyContent: "center",
        marginRight: 16,
    },
    memberInitials: {
        color: "#d4d4d4",
        fontSize: 18,
        fontWeight: "bold",
    },
    memberInfo: {
        flex: 1,
    },
    memberName: {
        fontSize: 16,
        color: "#f5f5f5",
        fontWeight: "500",
    },
    memberRole: {
        fontSize: 14,
        color: "#94a3b8",
    },
    actionsContainer: {
        flexDirection: "row",
        justifyContent: "space-around",
        marginHorizontal: 16,
        gap: 12,
    },
    actionButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 14,
        borderRadius: 12,
        flex: 1,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 5,
    },
    joinButton: {
        backgroundColor: "#60a5fa",
    },
    joinAdminButton: {
        backgroundColor: "#8b5cf6",
    },
    viewButton: {
        backgroundColor: "#22c55e",
    },
    leaveButton: {
        backgroundColor: "#f43f5e",
    },
    addEventButton: {
        backgroundColor: "#22c55e",
    },
    createPostButton: {
        backgroundColor: "#f97316",
    },
    actionButtonText: {
        color: "white",
        fontWeight: "600",
        fontSize: 16,
        marginLeft: 8,
    },
    adminButtonsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
    },
    adminButton: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#60a5fa',
        marginHorizontal: 4,
    },
    adminButtonText: {
        color: '#60a5fa',
        fontSize: 14,
        marginLeft: 6,
        fontWeight: '500',
    },
    modalOverlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
    },
    modalContent: {
        width: '85%',
        backgroundColor: '#1c1c1c',
        borderRadius: 16,
        padding: 24,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.5,
        shadowRadius: 8,
        elevation: 10,
    },
    modalTitle: {
        fontSize: 22,
        fontWeight: 'bold',
        marginBottom: 12,
        color: '#f5f5f5',
    },
    modalSubtitle: {
        fontSize: 15,
        color: '#a3a3a3',
        textAlign: 'center',
        marginBottom: 24,
    },
    modalInput: {
        width: '100%',
        borderWidth: 1,
        borderColor: '#444',
        borderRadius: 10,
        padding: 14,
        fontSize: 16,
        backgroundColor: '#2a2a2a',
        color: '#f5f5f5',
        marginBottom: 20,
    },
    modalButtonContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        width: '100%',
        gap: 10,
    },
    modalButton: {
        flex: 1,
        padding: 14,
        borderRadius: 10,
        alignItems: 'center',
    },
    modalCancelButton: {
        backgroundColor: '#444',
    },
    modalConfirmButton: {
        backgroundColor: '#60a5fa',
    },
    modalButtonText: {
        color: 'white',
        fontWeight: '600',
        fontSize: 16,
    },
    // New styles for the Club Posts section
    postItem: {
        backgroundColor: '#2a2a2a',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 3,
    },
    postHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },
    postTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#f5f5f5',
        marginLeft: 10,
    },
    postContent: {
        fontSize: 15,
        color: '#a3a3a3',
        lineHeight: 22,
    },
});