import React, { useState, useEffect } from "react";
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator,Platform, ScrollView, Alert, StatusBar, Dimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { auth, db } from "./firebase";
import { doc, getDoc, updateDoc, arrayUnion, arrayRemove } from "firebase/firestore";
import { Ionicons, Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { RefreshControl } from "react-native";
import { LinearGradient } from 'expo-linear-gradient';

const { width } = Dimensions.get('window');

const VisitProfile = () => {
    const { userId } = useLocalSearchParams();
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [connectionStatus, setConnectionStatus] = useState(null);
    const [currentUserConnections, setCurrentUserConnections] = useState([]);
    
    const isCurrentUserProfile = auth.currentUser?.uid === userId;

    const fetchProfile = async () => {
        try {
            if (!userId) {
                Alert.alert("Error", "No user ID provided");
                router.back();
                return;
            }

            const userDocRef = doc(db, "users", userId);
            const userDoc = await getDoc(userDocRef);
            
            if (userDoc.exists()) {
                const userData = userDoc.data();
                setProfile(userData);
            } else {
                Alert.alert("Error", "User profile not found");
                router.back();
            }
        } catch (error) {
            console.error("Error fetching profile:", error);
            Alert.alert("Error", "Failed to load profile");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const fetchCurrentUserConnections = async () => {
        try {
            const currentUser = auth.currentUser;
            if (currentUser && !isCurrentUserProfile) {
                const currentUserDocRef = doc(db, "users", currentUser.uid);
                const currentUserDoc = await getDoc(currentUserDocRef);
                
                if (currentUserDoc.exists()) {
                    const currentUserData = currentUserDoc.data();
                    const connections = currentUserData.connections || [];
                    setCurrentUserConnections(connections);
                    
                    if (connections.includes(userId)) {
                        setConnectionStatus("connected");
                    } else {
                        setConnectionStatus("not_connected");
                    }
                }
            } else if (isCurrentUserProfile) {
                setConnectionStatus("self");
            }
        } catch (error) {
            console.error("Error fetching current user connections:", error);
        }
    };

    useEffect(() => {
        if (userId) {
            fetchProfile();
            fetchCurrentUserConnections();
        }
    }, [userId, isCurrentUserProfile]);

    const onRefresh = async () => {
        setRefreshing(true);
        await fetchProfile();
        await fetchCurrentUserConnections();
    };

    const handleConnect = async () => {
        try {
            const currentUser = auth.currentUser;
            if (!currentUser) {
                Alert.alert("Error", "You need to be logged in to connect");
                return;
            }
            if (isCurrentUserProfile) return;

            setLoading(true);
            
            const currentUserDocRef = doc(db, "users", currentUser.uid);
            await updateDoc(currentUserDocRef, {
                connections: arrayUnion(userId)
            });

            const otherUserDocRef = doc(db, "users", userId);
            await updateDoc(otherUserDocRef, {
                connections: arrayUnion(currentUser.uid)
            });

            setConnectionStatus("connected");
            setCurrentUserConnections([...currentUserConnections, userId]);
            Alert.alert("Success", "Connection added successfully");
        } catch (error) {
            console.error("Error connecting:", error);
            Alert.alert("Error", "Failed to add connection");
        } finally {
            setLoading(false);
        }
    };

    const handleDisconnect = async () => {
        try {
            const currentUser = auth.currentUser;
            if (!currentUser) return;

            Alert.alert(
                "Disconnect",
                "Are you sure you want to disconnect from this user?",
                [
                    { text: "Cancel", style: "cancel" },
                    { 
                        text: "Disconnect", 
                        onPress: async () => {
                            setLoading(true);
                            
                            const currentUserDocRef = doc(db, "users", currentUser.uid);
                            await updateDoc(currentUserDocRef, {
                                connections: arrayRemove(userId)
                            });

                            const otherUserDocRef = doc(db, "users", userId);
                            await updateDoc(otherUserDocRef, {
                                connections: arrayRemove(currentUser.uid)
                            });

                            setConnectionStatus("not_connected");
                            setCurrentUserConnections(currentUserConnections.filter(id => id !== userId));
                            Alert.alert("Success", "Disconnected successfully");
                            setLoading(false);
                        }
                    }
                ]
            );
        } catch (error) {
            console.error("Error disconnecting:", error);
            Alert.alert("Error", "Failed to disconnect");
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.loadingContainer}>
                <StatusBar barStyle="light-content" />
                <View style={styles.centered}>
                    <ActivityIndicator size="large" color="#ffffff" />
                    <Text style={styles.loadingText}>Loading profile...</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (!profile) {
        return (
            <SafeAreaView style={styles.container}>
                <StatusBar barStyle="dark-content" />
                <View style={styles.centered}>
                    <Text style={styles.errorText}>No profile data found</Text>
                </View>
            </SafeAreaView>
        );
    }

    const fullName = `${profile.firstName || ""} ${profile.lastName || ""}`.trim();
    const initials = fullName.split(" ").map(n => n[0]).join("");

    const getDesignationColor = (designation) => {
        switch (designation) {
            case 'coordinator': return '#ff6b6b';
            case 'sub-coordinator': return '#ffa726';
            case 'member': return '#2563eb';
            default: return '#8e8e93';
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" />
            <ScrollView 
                contentContainerStyle={styles.scrollContainer}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        colors={["#ffffff"]}
                        tintColor="#ffffff"
                        progressBackgroundColor="#6366f1"
                    />
                }
            >
                {/* Profile Header with Gradient */}
                <LinearGradient
                    colors={['#6366f1', '#8b5cf6']}
                    style={styles.profileHeader}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <View style={styles.headerTopBar}>
                        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                            <Ionicons name="arrow-back-sharp" size={24} color="#ffffff" />
                        </TouchableOpacity>
                        <Text style={styles.headerTitle}>{fullName}'s Profile</Text>
                        <View style={{ width: 24 }} />
                    </View>
                    <View style={styles.profileDetailsContainer}>
                        <View style={styles.avatarCircle}>
                            <Text style={styles.avatarText}>{initials}</Text>
                        </View>
                        <Text style={styles.profileName}>{fullName}</Text>
                        <Text style={styles.profileDepartment}>{profile.department}</Text>
                        <Text style={styles.profileEmail}>{profile.email}</Text>
                    </View>
                    
                    {/* Action Buttons */}
                    <View style={styles.actionButtonsContainer}>
                        {connectionStatus === "not_connected" && (
                            <TouchableOpacity 
                                style={styles.connectButton}
                                onPress={handleConnect}
                                activeOpacity={0.7}
                            >
                                <Ionicons name="person-add-outline" size={18} color="white" />
                                <Text style={styles.connectButtonText}>Connect</Text>
                            </TouchableOpacity>
                        )}
                        
                        {connectionStatus === "connected" && (
                            <>
                                <TouchableOpacity 
                                    style={styles.messageButton}
                                    onPress={() => router.push(`/chat/${userId}`)}
                                    activeOpacity={0.7}
                                >
                                    <Ionicons name="chatbox-ellipses-outline" size={18} color="#2563eb" />
                                    <Text style={styles.messageButtonText}>Message</Text>
                                </TouchableOpacity>
                                <TouchableOpacity 
                                    style={styles.connectedButton}
                                    onPress={handleDisconnect}
                                    activeOpacity={0.7}
                                >
                                    <Ionicons name="checkmark-outline" size={18} color="#ffffff" />
                                    <Text style={styles.connectedButtonText}>Connected</Text>
                                </TouchableOpacity>
                            </>
                        )}
                    </View>
                </LinearGradient>

                <View style={styles.contentContainer}>
                    {/* About Section Card */}
                    <View style={styles.card}>
                        <View style={styles.sectionHeader}>
                            <Ionicons name="person-circle-outline" size={20} color="#2563eb" />
                            <Text style={styles.sectionTitle}>About</Text>
                        </View>
                        <Text style={styles.sectionContent}>
                            {profile.bio || "No bio added yet."}
                        </Text>
                    </View>

                    {/* Skills Section Card */}
                    <View style={styles.card}>
                        <View style={styles.sectionHeader}>
                            <Ionicons name="build-outline" size={20} color="#2563eb" />
                            <Text style={styles.sectionTitle}>Skills</Text>
                        </View>
                        {profile.skills?.length === 0 ? (
                            <Text style={styles.sectionContent}>No skills added yet.</Text>
                        ) : (
                            <View style={styles.skillsRow}>
                                {(profile.skills || []).map((skill) => (
                                    <View key={skill} style={styles.skillPill}>
                                        <Text style={styles.skillText}>{skill}</Text>
                                    </View>
                                ))}
                            </View>
                        )}
                    </View>

                    {/* Clubs Section Card */}
                    <View style={styles.card}>
                        <View style={styles.sectionHeader}>
                            <Ionicons name="people-outline" size={20} color="#2563eb" />
                            <Text style={styles.sectionTitle}>Joined Clubs</Text>
                        </View>
                        {(!profile.joinedClubs || profile.joinedClubs.length === 0) ? (
                            <View style={styles.emptyState}>
                                <Text style={styles.sectionContent}>No clubs joined yet.</Text>
                            </View>
                        ) : (
                            profile.joinedClubs.map((club) => (
                                <TouchableOpacity
                                    key={club.clubId}
                                    style={styles.clubItem}
                                    onPress={() => router.push(`/clubs?clubId=${club.clubId}`)}
                                    activeOpacity={0.7}
                                >
                                    <View style={styles.clubInfo}>
                                        <Text style={styles.clubName}>{club.clubName}</Text>
                                        <Text style={styles.clubJoinedDate}>Joined: {new Date(club.joinedDate).toLocaleDateString()}</Text>
                                    </View>
                                    <View style={[styles.designationBadge, { backgroundColor: getDesignationColor(club.designation) }]}>
                                        <Text style={styles.designationText}>{club.designation}</Text>
                                    </View>
                                </TouchableOpacity>
                            ))
                        )}
                    </View>

                    {/* Projects Section Card */}
                    <View style={styles.card}>
                        <View style={styles.sectionHeader}>
                            <Ionicons name="folder-outline" size={20} color="#2563eb" />
                            <Text style={styles.sectionTitle}>Projects</Text>
                        </View>
                        {(profile.projects || []).length === 0 ? (
                            <Text style={styles.sectionContent}>No projects added yet.</Text>
                        ) : (
                            (profile.projects || []).map((project, idx) => (
                                <View key={idx} style={styles.projectItem}>
                                    <Text style={styles.projectName}>{project.name}</Text>
                                    <Text style={styles.projectDesc}>{project.description}</Text>
                                    <Text style={styles.projectDate}>
                                        {new Date(project.createdAt).toLocaleDateString()}
                                    </Text>
                                </View>
                            ))
                        )}
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#f8fafc",
    },
    scrollContainer: {
        flexGrow: 1,
    },
    centered: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    loadingContainer: {
        flex: 1,
        backgroundColor: '#6366f1',
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 16,
        fontSize: 16,
        color: "#ffffff",
        fontWeight: '500',
    },
    errorText: {
        fontSize: 16,
        color: "#ff6b6b",
        textAlign: "center",
        fontWeight: '600',
    },
    profileHeader: {
        paddingBottom: 40,
        paddingHorizontal: 20,
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 5,
    },
    headerTopBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight + 10 : 0,
    },
    backButton: {
        padding: 8,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#ffffff',
    },
    profileDetailsContainer: {
        alignItems: 'center',
        marginTop: 10,
    },
    avatarCircle: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: "rgba(255, 255, 255, 0.2)",
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 10,
        borderWidth: 4,
        borderColor: '#ffffff',
    },
    avatarText: {
        color: "white",
        fontSize: 32,
        fontWeight: "bold",
    },
    profileName: {
        fontSize: 24,
        fontWeight: "800",
        color: "#ffffff",
        marginTop: 10,
    },
    profileDepartment: {
        fontSize: 16,
        color: "#eef2ff",
        marginTop: 4,
        fontWeight: '600',
    },
    profileEmail: {
        fontSize: 14,
        color: "#eef2ff",
        marginTop: 4,
        fontWeight: '500',
    },
    actionButtonsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 20,
        gap: 10,
    },
    connectButton: {
        flexDirection: "row",
        backgroundColor: "#ffffff",
        borderRadius: 12,
        paddingVertical: 14,
        paddingHorizontal: 24,
        alignItems: "center",
        justifyContent: "center",
        flex: 1,
    },
    connectButtonText: {
        color: "#2563eb",
        fontWeight: "700",
        marginLeft: 8,
        fontSize: 16,
    },
    connectedButton: {
        flexDirection: "row",
        backgroundColor: "#2563eb",
        borderRadius: 12,
        paddingVertical: 14,
        paddingHorizontal: 24,
        alignItems: "center",
        justifyContent: "center",
        flex: 1,
        marginLeft: 10,
    },
    connectedButtonText: {
        color: "white",
        fontWeight: "700",
        marginLeft: 8,
        fontSize: 16,
    },
    messageButton: {
        flexDirection: 'row',
        backgroundColor: '#eef2ff',
        borderRadius: 12,
        paddingVertical: 14,
        paddingHorizontal: 24,
        alignItems: 'center',
        justifyContent: 'center',
        flex: 1,
    },
    messageButtonText: {
        color: '#2563eb',
        fontWeight: '700',
        marginLeft: 8,
        fontSize: 16,
    },
    contentContainer: {
        padding: 20,
        marginTop: -30, // Overlap the content with the header
    },
    card: {
        backgroundColor: "white",
        borderRadius: 20,
        padding: 24,
        marginBottom: 20,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 3,
    },
    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 20,
        paddingBottom: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#f0f0f0',
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#1a1a2e",
        marginLeft: 12,
    },
    sectionContent: {
        fontSize: 16,
        color: "#4a4a4a",
        lineHeight: 24,
        fontWeight: '400',
    },
    skillsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        marginBottom: -8,
    },
    skillPill: {
        backgroundColor: "#e0e7ff",
        borderRadius: 20,
        paddingHorizontal: 16,
        paddingVertical: 10,
        marginRight: 8,
        marginBottom: 8,
    },
    skillText: {
        color: "#2563eb",
        fontWeight: "600",
        fontSize: 14,
    },
    emptyState: {
        alignItems: "flex-start",
    },
    clubItem: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: 16,
        borderBottomWidth: 1,
        borderBottomColor: "#f0f0f0",
    },
    clubInfo: {
        flex: 1,
        marginRight: 16,
    },
    clubName: {
        fontSize: 18,
        fontWeight: "700",
        color: "#1a1a2e",
        marginBottom: 6,
    },
    clubJoinedDate: {
        fontSize: 14,
        color: "#8e8e93",
        fontWeight: '500',
    },
    designationBadge: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
    },
    designationText: {
        color: "white",
        fontSize: 12,
        fontWeight: "700",
        textTransform: 'capitalize',
    },
    projectItem: {
        marginBottom: 24,
        paddingBottom: 24,
        borderBottomWidth: 1,
        borderBottomColor: "#f0f0f0",
    },
    projectName: {
        fontWeight: "700",
        color: "#1a1a2e",
        fontSize: 18,
    },
    projectDesc: {
        color: "#4a4a4a",
        fontSize: 15,
        lineHeight: 22,
        marginBottom: 8,
        fontWeight: '400',
    },
    projectDate: {
        color: "#8e8e93",
        fontSize: 13,
        fontWeight: '500',
    },
});

export default VisitProfile;