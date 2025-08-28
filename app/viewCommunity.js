import { useEffect, useState } from "react";
import { 
    View, 
    Text, 
    TouchableOpacity, 
    StyleSheet, 
    FlatList, 
    Alert, 
    ActivityIndicator, 
    Image,
    ScrollView,
    RefreshControl
} from "react-native";
import { Ionicons, MaterialIcons, Feather } from "@expo/vector-icons";
import { LinearGradient } from 'expo-linear-gradient';
import { db, auth } from "./firebase";
import { doc, getDoc, updateDoc, arrayUnion } from "firebase/firestore";
import { useLocalSearchParams, router } from "expo-router";
import * as Haptics from 'expo-haptics';
import { SafeAreaView } from "react-native-safe-area-context";

export default function CommunityDetails() {
    const [community, setCommunity] = useState(null);
    const [userCommunity, setUserCommunity] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [isMember, setIsMember] = useState(false);
    const [hasRequested, setHasRequested] = useState(false);
    const { communityId } = useLocalSearchParams();

    const fetchData = async () => {
        try {
            setLoading(true);
            await fetchCommunityDetails();
            await fetchUserCommunity();
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const fetchCommunityDetails = async () => {
        try {
            const docRef = doc(db, "communites", communityId);
            const docSnap = await getDoc(docRef);
            
            if (docSnap.exists()) {
                const data = docSnap.data();
                setCommunity({ id: docSnap.id, ...data });
                
                // Check if current user is a member
                const user = auth.currentUser;
                if (user && data.members?.includes(user.uid)) {
                    setIsMember(true);
                }
                
                // Check if user has pending request
                if (user && data.joinRequests?.includes(user.uid)) {
                    setHasRequested(true);
                }
            } else {
                Alert.alert("Error", "Community not found.");
                router.back();
            }
        } catch (error) {
            console.error("Error fetching community details:", error);
            Alert.alert("Error", "Failed to load community details.");
        }
    };

    const fetchUserCommunity = async () => {
        try {
            const user = auth.currentUser;
            if (!user) {
                setUserCommunity(null);
                return;
            }

            const userDocRef = doc(db, "users", user.uid);
            const userDocSnap = await getDoc(userDocRef);

            if (userDocSnap.exists()) {
                const userData = userDocSnap.data();
                setUserCommunity(userData.communityId || null);
            }
        } catch (error) {
            console.error("Error fetching user community:", error);
        }
    };

    const handleJoinRequest = async () => {
        try {
            setLoading(true);
            const user = auth.currentUser;
            if (!user) {
                Alert.alert("Authentication Required", "Please sign in to join a community");
                router.push("/login");
                return;
            }

            const communityRef = doc(db, "communities", communityId);
            await updateDoc(communityRef, {
                joinRequests: arrayUnion(user.uid)
            });

            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setHasRequested(true);
            Alert.alert(
                "Request Sent", 
                "Your request to join this community has been sent to the coordinator for approval.",
                [{ text: "OK", onPress: () => fetchData() }]
            );
        } catch (error) {
            console.error("Error sending join request:", error);
            Alert.alert("Error", "Failed to send join request");
        } finally {
            setLoading(false);
        }
    };

    const handleRefresh = () => {
        setRefreshing(true);
        fetchData();
    };

    useEffect(() => {
        if (communityId) {
            fetchData();
        }
    }, [communityId]);

    if (loading && !refreshing) {
        return (
            <SafeAreaView style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#4E7BFF" />
            </SafeAreaView>
        );
    }

    if (!community) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.errorContainer}>
                    <MaterialIcons name="error-outline" size={48} color="#FF6B6B" />
                    <Text style={styles.errorText}>Community not found</Text>
                    <TouchableOpacity 
                        style={styles.backButton}
                        onPress={() => router.back()}
                    >
                        <Text style={styles.backButtonText}>Go Back</Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <ScrollView
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={handleRefresh}
                        colors={['#4E7BFF']}
                        tintColor="#4E7BFF"
                    />
                }
            >
                {/* Header Section */}
                <LinearGradient
                    colors={['#4E7BFF', '#6C5CE7']}
                    style={styles.header}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <View style={styles.headerContent}>
                        {community.image ? (
                            <Image 
                                source={{ uri: community.image }} 
                                style={styles.communityImage} 
                            />
                        ) : (
                            <View style={styles.communityIcon}>
                                <Ionicons name="people" size={40} color="#ffffff" />
                            </View>
                        )}
                        <Text style={styles.communityName}>{community.name}</Text>
                        <View style={styles.memberCountContainer}>
                            <Ionicons name="people-outline" size={16} color="#E0E7FF" />
                            <Text style={styles.memberCount}>
                                {community.members?.length || 0} members
                            </Text>
                        </View>
                    </View>
                </LinearGradient>

                {/* Main Content */}
                <View style={styles.content}>
                    {/* About Section */}
                    <View style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <Ionicons name="information-circle-outline" size={24} color="#4E7BFF" />
                            <Text style={styles.sectionTitle}>About</Text>
                        </View>
                        <Text style={styles.communityDescription}>{community.description}</Text>
                    </View>

                    {/* Rules Section (only visible to members) */}
                    {isMember && (
                        <View style={styles.section}>
                            <View style={styles.sectionHeader}>
                                <Ionicons name="list-circle-outline" size={24} color="#4E7BFF" />
                                <Text style={styles.sectionTitle}>Community Rules</Text>
                            </View>
                            <FlatList
                                data={community.rules || []}
                                keyExtractor={(item, index) => index.toString()}
                                scrollEnabled={false}
                                renderItem={({ item }) => (
                                    <View style={styles.ruleItem}>
                                        <View style={styles.ruleIcon}>
                                            <Feather name="check" size={14} color="#4E7BFF" />
                                        </View>
                                        <Text style={styles.ruleText}>{item}</Text>
                                    </View>
                                )}
                            />
                        </View>
                    )}

                    {/* Activities/Events Section (only visible to members) */}
                    {isMember && (
                        <View style={styles.section}>
                            <View style={styles.sectionHeader}>
                                <Ionicons name="calendar-outline" size={24} color="#4E7BFF" />
                                <Text style={styles.sectionTitle}>Upcoming Events</Text>
                            </View>
                            {community.events?.length > 0 ? (
                                <FlatList
                                    data={community.events}
                                    keyExtractor={(item, index) => index.toString()}
                                    scrollEnabled={false}
                                    renderItem={({ item }) => (
                                        <View style={styles.eventItem}>
                                            <Text style={styles.eventTitle}>{item.title}</Text>
                                            <Text style={styles.eventDate}>
                                                {new Date(item.date).toLocaleDateString()} • {item.time}
                                            </Text>
                                            <Text style={styles.eventLocation}>
                                                <Ionicons name="location-outline" size={14} color="#64748B" />
                                                {item.location}
                                            </Text>
                                        </View>
                                    )}
                                />
                            ) : (
                                <Text style={styles.emptyText}>No upcoming events scheduled</Text>
                            )}
                        </View>
                    )}

                    {/* Join/Status Section */}
                    <View style={styles.actionSection}>
                        {!auth.currentUser ? (
                            <TouchableOpacity
                                style={[styles.actionButton, styles.loginButton]}
                                onPress={() => router.push("/login")}
                            >
                                <Text style={styles.actionButtonText}>Sign In to Join</Text>
                            </TouchableOpacity>
                        ) : isMember ? (
                            <View style={[styles.statusContainer, styles.memberStatus]}>
                                <Ionicons name="checkmark-done-circle" size={24} color="#10B981" />
                                <Text style={styles.statusText}>You're a member</Text>
                            </View>
                        ) : hasRequested ? (
                            <View style={[styles.statusContainer, styles.pendingStatus]}>
                                <Ionicons name="time-outline" size={24} color="#F59E0B" />
                                <Text style={styles.statusText}>Request Pending Approval</Text>
                            </View>
                        ) : (
                            <TouchableOpacity
                                style={[styles.actionButton, styles.joinButton]}
                                onPress={handleJoinRequest}
                                disabled={loading}
                            >
                                {loading ? (
                                    <ActivityIndicator color="#FFFFFF" />
                                ) : (
                                    <>
                                        <Ionicons name="person-add-outline" size={20} color="#FFFFFF" />
                                        <Text style={styles.actionButtonText}>Request to Join</Text>
                                    </>
                                )}
                            </TouchableOpacity>
                        )}
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#F8FAFC',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
    },
    errorContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    errorText: {
        fontSize: 20,
        fontFamily: 'Inter-SemiBold',
        color: '#1F2937',
        marginTop: 16,
        marginBottom: 24,
        textAlign: 'center',
    },
    backButton: {
        backgroundColor: '#4E7BFF',
        borderRadius: 12,
        paddingVertical: 12,
        paddingHorizontal: 24,
    },
    backButtonText: {
        color: '#FFFFFF',
        fontFamily: 'Inter-SemiBold',
        fontSize: 16,
    },
    header: {
        paddingVertical: 32,
        paddingHorizontal: 24,
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 12,
        elevation: 8,
    },
    headerContent: {
        alignItems: 'center',
    },
    communityImage: {
        width: 100,
        height: 100,
        borderRadius: 50,
        borderWidth: 3,
        borderColor: 'rgba(255, 255, 255, 0.3)',
    },
    communityIcon: {
        width: 100,
        height: 100,
        borderRadius: 50,
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 3,
        borderColor: 'rgba(255, 255, 255, 0.3)',
    },
    communityName: {
        fontSize: 28,
        fontFamily: 'Inter-Bold',
        color: '#FFFFFF',
        marginTop: 16,
        textAlign: 'center',
    },
    memberCountContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 8,
    },
    memberCount: {
        fontSize: 16,
        fontFamily: 'Inter-Medium',
        color: '#E0E7FF',
        marginLeft: 6,
    },
    content: {
        padding: 24,
    },
    section: {
        marginBottom: 32,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 20,
        fontFamily: 'Inter-SemiBold',
        color: '#1F2937',
        marginLeft: 8,
    },
    communityDescription: {
        fontSize: 16,
        fontFamily: 'Inter-Regular',
        color: '#4B5563',
        lineHeight: 24,
    },
    ruleItem: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginBottom: 12,
    },
    ruleIcon: {
        backgroundColor: '#E0E7FF',
        width: 24,
        height: 24,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    ruleText: {
        fontSize: 15,
        fontFamily: 'Inter-Regular',
        color: '#374151',
        flex: 1,
        lineHeight: 22,
    },
    eventItem: {
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
    },
    eventTitle: {
        fontSize: 16,
        fontFamily: 'Inter-SemiBold',
        color: '#1F2937',
        marginBottom: 4,
    },
    eventDate: {
        fontSize: 14,
        fontFamily: 'Inter-Regular',
        color: '#6B7280',
        marginBottom: 4,
    },
    eventLocation: {
        fontSize: 14,
        fontFamily: 'Inter-Regular',
        color: '#6B7280',
    },
    emptyText: {
        fontSize: 14,
        fontFamily: 'Inter-Regular',
        color: '#9CA3AF',
        fontStyle: 'italic',
    },
    actionSection: {
        marginTop: 24,
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
        padding: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 4,
    },
    joinButton: {
        backgroundColor: '#4E7BFF',
    },
    loginButton: {
        backgroundColor: '#1F2937',
    },
    actionButtonText: {
        color: '#FFFFFF',
        fontFamily: 'Inter-SemiBold',
        fontSize: 16,
        marginLeft: 8,
    },
    statusContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
        padding: 16,
    },
    memberStatus: {
        backgroundColor: '#ECFDF5',
    },
    pendingStatus: {
        backgroundColor: '#FEF3C7',
    },
    statusText: {
        fontFamily: 'Inter-SemiBold',
        fontSize: 16,
        marginLeft: 8,
    },
});