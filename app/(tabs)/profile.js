import React, { useState, useEffect, useRef } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
    ScrollView,
    Alert,
    Dimensions,
    RefreshControl,
    Modal,
    TouchableWithoutFeedback,
    Keyboard,
    TextInput,
    FlatList,
    Image,
    StatusBar,
    Platform
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { auth, db } from ".././firebase";
import { signOut } from "firebase/auth";
import { doc, getDoc, updateDoc, collection, query, where, getDocs } from "firebase/firestore";
import { Ionicons, Feather, MaterialIcons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import profileImage from '../../assets/profile.jpg';

const { width, height } = Dimensions.get('window');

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
    accentGreen: '#4CAF50',
    accentRed: '#EF5350',
    gradientStart: '#BB86FC',
    gradientEnd: '#6200EE',
};


export default function Profile() {
    const [profile, setProfile] = useState(null);
    const [isEditing, setIsEditing] = useState(false);
    const [editedProfile, setEditedProfile] = useState(null);
    const [newSkill, setNewSkill] = useState("");
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [newProject, setNewProject] = useState("");
    const [newProjectDescription, setNewProjectDescription] = useState("");
    const [connections, setConnections] = useState([]);
    const [activeTab, setActiveTab] = useState('about');
    const [showProfileImageModal, setShowProfileImageModal] = useState(false);
    
    const insets = useSafeAreaInsets();

    const fetchUserProfile = async () => {
        try {
            const user = auth.currentUser;
            if (user) {
                const userDocRef = doc(db, "users", user.uid);
                const userDoc = await getDoc(userDocRef);
                
                if (userDoc.exists()) {
                    const userData = userDoc.data();
                    
                    const fieldsToInit = [
                        'joinedClubs', 'skills', 'projects', 'connections', 'bio'
                    ];
                    
                    fieldsToInit.forEach(field => {
                        if (!userData[field]) {
                            userData[field] = field === 'bio' ? "" : [];
                        }
                    });
                    
                    setProfile(userData);
                    setEditedProfile({...userData});
                    await fetchConnections(userData.connections);
                } else {
                    Alert.alert("Error", "User profile not found");
                }
            }
        } catch (error) {
            console.error("Error fetching profile:", error);
            Alert.alert("Error", "Failed to load profile");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const fetchConnections = async (connectionIds) => {
        if (!connectionIds || connectionIds.length === 0) {
            setConnections([]);
            return;
        }
        try {
            const usersRef = collection(db, "users");
            const q = query(usersRef, where("__name__", "in", connectionIds.slice(0, 20)));
            const querySnapshot = await getDocs(q);
            
            setConnections(querySnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            })));
        } catch (error) {
            console.error("Error fetching connections:", error);
        }
    };

    useEffect(() => {
        fetchUserProfile();
    }, []);

    const onRefresh = async () => {
        setRefreshing(true);
        await fetchUserProfile();
    };
    
    const handleTabPress = (tab) => {
        Haptics.selectionAsync();
        setActiveTab(tab);
    };
    
    const handleSave = async () => {
        try {
            setLoading(true);
            const user = auth.currentUser;
            if (user) {
                const userDocRef = doc(db, "users", user.uid);
                await updateDoc(userDocRef, {
                    ...editedProfile,
                    updatedAt: new Date().toISOString()
                });
                setProfile(editedProfile);
                setIsEditing(false);
                Alert.alert("Success", "Profile updated successfully");
            }
        } catch (error) {
            console.error("Error updating profile:", error);
            Alert.alert("Error", "Failed to update profile");
        } finally {
            setLoading(false);
        }
    };

    const handleCancel = () => {
        setEditedProfile({...profile});
        setIsEditing(false);
    };

    const addSkill = () => {
        if (newSkill.trim() && !editedProfile.skills.includes(newSkill.trim())) {
            setEditedProfile({
                ...editedProfile,
                skills: [...editedProfile.skills, newSkill.trim()],
            });
            setNewSkill("");
        }
    };

    const removeSkill = (skillToRemove) => {
        setEditedProfile({
            ...editedProfile,
            skills: editedProfile.skills.filter((skill) => skill !== skillToRemove),
        });
    };

    const addProject = () => {
        if (newProject.trim()) {
            setEditedProfile({
                ...editedProfile,
                projects: [...(editedProfile.projects || []), {
                    name: newProject.trim(),
                    description: newProjectDescription.trim(),
                    createdAt: new Date().toISOString()
                }]
            });
            setNewProject("");
            setNewProjectDescription("");
            setIsModalVisible(false);
        }
    };

    const removeProject = (indexToRemove) => {
        setEditedProfile({
            ...editedProfile,
            projects: (editedProfile.projects || []).filter((_, index) => index !== indexToRemove)
        });
    };

    const handleLogout = () => {
        Alert.alert(
            "Sign Out",
            "Are you sure you want to sign out?",
            [
                { text: "Cancel", style: "cancel" },
                { 
                    text: "Sign Out",
                    onPress: async () => {
                        try {
                            await signOut(auth);
                            await AsyncStorage.removeItem("user");
                            router.replace("/login");
                        } catch (error) {
                            console.error("Error logging out:", error);
                            Alert.alert("Error", "Failed to logout");
                        }
                    }
                }
            ]
        );
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.loadingContainer} edges={['top', 'left', 'right']}>
                <StatusBar barStyle="light-content" backgroundColor={colors.background} />
                <View style={styles.centered}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={styles.loadingText}>Loading profile...</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (!profile) {
        return (
            <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
                <StatusBar barStyle="light-content" backgroundColor={colors.background} />
                <View style={styles.centered}>
                    <Text style={styles.errorText}>No profile data found</Text>
                </View>
            </SafeAreaView>
        );
    }

    const currentProfile = isEditing ? editedProfile : profile;
    const fullName = `${currentProfile.firstName || ""} ${currentProfile.lastName || ""}`.trim();

    const getDesignationColor = (designation) => {
        switch (designation) {
            case 'coordinator': return colors.accentRed;
            case 'sub-coordinator': return colors.secondary;
            case 'member': return colors.primary;
            default: return colors.textSecondary;
        }
    };

    const renderConnectionItem = ({ item }) => (
        <TouchableOpacity 
            style={styles.connectionListItem}
            onPress={() => router.push(`/visitProfile?userId=${item.id}`)}
            activeOpacity={0.8}
        >
            <View style={styles.connectionListAvatar}>
                <Text style={styles.connectionListAvatarText}>
                    {`${item.firstName?.[0] || ''}${item.lastName?.[0] || ''}`}
                </Text>
            </View>
            <View style={styles.connectionListInfo}>
                <Text style={styles.connectionListName}>{`${item.firstName || ''} ${item.lastName || ''}`.trim()}</Text>
                <Text style={styles.connectionListDept}>{item.department || 'Member'}</Text>
            </View>
            <Feather name="chevron-right" size={20} color={colors.textSecondary} />
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor={colors.background} />
            
            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        colors={[colors.primary]}
                        tintColor={colors.primary}
                        progressBackgroundColor={colors.surface}
                    />
                }
                showsVerticalScrollIndicator={false}
            >
                {/* Header with back button and title */}
                <LinearGradient
                    colors={[colors.gradientStart, colors.gradientEnd]}
                    style={styles.header}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                >
                    <SafeAreaView edges={['top']} style={styles.safeAreaHeader}>
                        <View style={styles.headerTopBar}>
                            <Text style={styles.headerTitle}>My Profile</Text>
                            <View style={styles.headerActions}>
                                {isEditing ? (
                                    <View style={styles.editActions}>
                                        <TouchableOpacity style={styles.cancelBtn} onPress={handleCancel} activeOpacity={0.7}>
                                            <Feather name="x" size={20} color={colors.primary} />
                                        </TouchableOpacity>
                                        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} activeOpacity={0.7}>
                                            <Feather name="check" size={20} color="white" />
                                        </TouchableOpacity>
                                    </View>
                                ) : (
                                    <TouchableOpacity style={styles.editBtn} onPress={() => setIsEditing(true)} activeOpacity={0.7}>
                                        <Feather name="edit-2" size={20} color={colors.textPrimary} />
                                    </TouchableOpacity>
                                )}
                            </View>
                        </View>
                        <View style={styles.profileHeaderContent}>
                            <TouchableOpacity 
                                onPress={() => setShowProfileImageModal(true)}
                                activeOpacity={0.8}
                            >
                                <View style={styles.profileImageContainer}>
                                    <Image 
                                        source={profileImage}
                                        style={styles.profileImage}
                                        resizeMode='center'
                                    />
                                </View>
                            </TouchableOpacity>
                            <Text style={styles.profileName}>{fullName}</Text>
                            <Text style={styles.profileId}>{currentProfile.department || 'Member'}</Text>
                        </View>
                    </SafeAreaView>
                </LinearGradient>

                {/* Main Content */}
                <View style={styles.content}>
                    {/* Stats Container - Using card style */}
                    <View style={styles.statsContainer}>
                        <View style={styles.statItem}>
                            <Text style={styles.statValue}>{connections.length}</Text>
                            <Text style={styles.statLabel}>Connections</Text>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <Text style={styles.statValue}>{currentProfile.joinedClubs?.length || 0}</Text>
                            <Text style={styles.statLabel}>Clubs</Text>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.statItem}>
                            <Text style={styles.statValue}>{currentProfile.projects?.length || 0}</Text>
                            <Text style={styles.statLabel}>Projects</Text>
                        </View>
                    </View>

                    {/* Tab Navigation */}
                    <View style={styles.tabContainer}>
                        {['about', 'connections', 'activity'].map((tab) => (
                            <TouchableOpacity
                                key={tab}
                                style={[styles.tab, activeTab === tab && styles.activeTab]}
                                onPress={() => handleTabPress(tab)}
                                activeOpacity={0.8}
                            >
                                <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
                                    {tab.charAt(0).toUpperCase() + tab.slice(1)}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    {/* Tab Content */}
                    <View style={styles.tabContent}>
                        {activeTab === 'about' && (
                            <>
                                {/* About Section */}
                                <View style={styles.card}>
                                    <View style={styles.sectionHeader}>
                                        <Text style={styles.sectionTitle}>About</Text>
                                    </View>
                                    {isEditing ? (
                                        <TextInput
                                            style={[styles.input, styles.textArea]}
                                            value={editedProfile.bio || ""}
                                            onChangeText={(text) => setEditedProfile({ ...editedProfile, bio: text })}
                                            multiline
                                            placeholder="Tell us about yourself..."
                                            placeholderTextColor={colors.textSecondary}
                                        />
                                    ) : (
                                        <Text style={styles.sectionContent}>
                                            {currentProfile.bio || "No bio added yet."}
                                        </Text>
                                    )}
                                </View>

                                {/* Skills Section */}
                                <View style={styles.card}>
                                    <View style={styles.sectionHeader}>
                                        <Text style={styles.sectionTitle}>Skills</Text>
                                    </View>
                                    <View style={styles.skillsRow}>
                                        {(currentProfile.skills || []).map((skill) => (
                                            <View key={skill} style={styles.skillPill}>
                                                <Text style={styles.skillText}>{skill}</Text>
                                                {isEditing && (
                                                    <TouchableOpacity
                                                        onPress={() => removeSkill(skill)}
                                                        activeOpacity={0.7}
                                                    >
                                                        <Feather name="x" size={14} color={colors.accentRed} style={styles.removeIcon} />
                                                    </TouchableOpacity>
                                                )}
                                            </View>
                                        ))}
                                    </View>
                                    {isEditing && (
                                        <View style={styles.addSkillRow}>
                                            <TextInput
                                                style={styles.skillInput}
                                                placeholder="Add a skill"
                                                placeholderTextColor={colors.textSecondary}
                                                value={newSkill}
                                                onChangeText={setNewSkill}
                                                onSubmitEditing={addSkill}
                                                returnKeyType="done"
                                            />
                                            <TouchableOpacity
                                                style={[styles.addButton, !newSkill.trim() && styles.disabledButton]}
                                                onPress={addSkill}
                                                activeOpacity={0.7}
                                                disabled={!newSkill.trim()}
                                            >
                                                <Feather name="plus" size={18} color="white" />
                                            </TouchableOpacity>
                                        </View>
                                    )}
                                </View>

                                {/* Clubs Section */}
                                <View style={styles.card}>
                                    <View style={styles.sectionHeader}>
                                        <Text style={styles.sectionTitle}>Joined Clubs</Text>
                                    </View>
                                    {(!currentProfile.joinedClubs || currentProfile.joinedClubs.length === 0) ? (
                                        <View style={styles.emptyState}>
                                            <MaterialCommunityIcons name="account-multiple-outline" size={48} color={colors.divider} />
                                            <Text style={styles.emptyStateTitle}>No clubs joined yet</Text>
                                            <Text style={styles.emptyStateText}>Join clubs to connect with like-minded people</Text>
                                            <TouchableOpacity
                                                style={styles.primaryButton}
                                                onPress={() => router.push("/clubs")}
                                                activeOpacity={0.8}
                                            >
                                                <Text style={styles.primaryButtonText}>Explore Clubs</Text>
                                            </TouchableOpacity>
                                        </View>
                                    ) : (
                                        currentProfile.joinedClubs.map((club) => (
                                            <TouchableOpacity
                                                key={club.clubId}
                                                style={styles.clubItem}
                                                onPress={() => router.push(`/viewClub?clubId=${club.clubId}`)}
                                                activeOpacity={0.8}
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

                                {/* Projects Section */}
                                <View style={styles.card}>
                                    <View style={styles.sectionHeader}>
                                        <Text style={styles.sectionTitle}>Projects</Text>
                                        {isEditing && (
                                            <TouchableOpacity
                                                onPress={() => setIsModalVisible(true)}
                                                activeOpacity={0.7}
                                                style={{ marginLeft: 'auto' }}
                                            >
                                                <Feather name="plus" size={24} color={colors.primary} />
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                    {(currentProfile.projects || []).length === 0 ? (
                                        <View style={styles.emptyState}>
                                            <MaterialCommunityIcons name="briefcase-outline" size={48} color={colors.divider} />
                                            <Text style={styles.emptyStateTitle}>No projects yet</Text>
                                            <Text style={styles.emptyStateText}>Showcase your work and achievements</Text>
                                            {isEditing && (
                                                <TouchableOpacity
                                                    style={styles.primaryButton}
                                                    onPress={() => setIsModalVisible(true)}
                                                    activeOpacity={0.8}
                                                >
                                                    <Text style={styles.primaryButtonText}>Add Project</Text>
                                                </TouchableOpacity>
                                            )}
                                        </View>
                                    ) : (
                                        (currentProfile.projects || []).map((project, idx) => (
                                            <View key={idx} style={styles.projectItem}>
                                                <View style={styles.projectHeader}>
                                                    <Text style={styles.projectName}>{project.name}</Text>
                                                    {isEditing && (
                                                        <TouchableOpacity
                                                            onPress={() => removeProject(idx)}
                                                            activeOpacity={0.7}
                                                        >
                                                            <Feather name="trash-2" size={16} color={colors.primary} />
                                                        </TouchableOpacity>
                                                    )}
                                                </View>
                                                <Text style={styles.projectDesc}>{project.description}</Text>
                                                <Text style={styles.projectDate}>
                                                    {new Date(project.createdAt).toLocaleDateString()}
                                                </Text>
                                            </View>
                                        ))
                                    )}
                                </View>
                            </>
                        )}

                        {activeTab === 'connections' && (
                            <View style={styles.connectionsCard}>
                                <View style={styles.connectionsListContainer}>
                                    {connections.length > 0 ? (
                                        <FlatList
                                            data={connections}
                                            renderItem={renderConnectionItem}
                                            keyExtractor={item => item.id}
                                            scrollEnabled={false}
                                            contentContainerStyle={styles.connectionsList}
                                        />
                                    ) : (
                                        <View style={styles.emptyState}>
                                            <MaterialCommunityIcons name="account-group-outline" size={64} color={colors.divider} />
                                            <Text style={styles.emptyStateTitle}>No connections yet</Text>
                                            <Text style={styles.emptyStateText}>
                                                Start connecting with others to build your network
                                            </Text>
                                        </View>
                                    )}
                                </View>
                            </View>
                        )}

                        {activeTab === 'activity' && (
                            <View style={styles.card}>
                                <View style={styles.emptyState}>
                                    <MaterialCommunityIcons name="chart-line" size={64} color={colors.divider} />
                                    <Text style={styles.emptyStateTitle}>Your Activity</Text>
                                    <Text style={styles.emptyStateText}>
                                        Your recent activities will appear here
                                    </Text>
                                </View>
                            </View>
                        )}
                    </View>

                    {/* Logout Button */}
                    <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.8}>
                        <View style={styles.logoutContent}>
                            <MaterialCommunityIcons name="logout" size={24} color={colors.accentRed} />
                            <Text style={styles.logoutButtonText}>Sign Out</Text>
                        </View>
                    </TouchableOpacity>
                </View>
            </ScrollView>

            {/* Add Project Modal */}
            <Modal visible={isModalVisible} transparent={true} animationType="fade">
                <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                    <View style={styles.modalOverlay}>
                        <View style={styles.modalContent}>
                            <View style={styles.modalHeader}>
                                <Text style={styles.modalTitle}>Add New Project</Text>
                                <TouchableOpacity onPress={() => setIsModalVisible(false)} style={styles.modalCloseButton}>
                                    <Feather name="x" size={24} color={colors.textSecondary} />
                                </TouchableOpacity>
                            </View>
                            <View style={styles.modalBody}>
                                <TextInput
                                    style={styles.input}
                                    placeholder="Project Name"
                                    placeholderTextColor={colors.textSecondary}
                                    value={newProject}
                                    onChangeText={setNewProject}
                                />
                                <TextInput
                                    style={[styles.input, styles.textArea]}
                                    placeholder="Project Description"
                                    placeholderTextColor={colors.textSecondary}
                                    value={newProjectDescription}
                                    onChangeText={setNewProjectDescription}
                                    multiline
                                />
                                <TouchableOpacity
                                    style={[styles.modalAddButton, !newProject.trim() && styles.disabledButton]}
                                    onPress={addProject}
                                    activeOpacity={0.8}
                                    disabled={!newProject.trim()}
                                >
                                    <Text style={styles.modalAddButtonText}>Add Project</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </TouchableWithoutFeedback>
            </Modal>

             {/* Profile Image Modal */}
            <Modal visible={showProfileImageModal} transparent={true} animationType="fade">
                <View style={styles.imageModalOverlay}>
                    <TouchableWithoutFeedback onPress={() => setShowProfileImageModal(false)}>
                        <View style={styles.imageModalBackground} />
                    </TouchableWithoutFeedback>
                    <View style={styles.imageModalContent}>
                        <Image 
                            source={profileImage}
                            style={styles.largeProfileImage}
                            resizeMode="contain"
                        />
                    </View>
                </View>
            </Modal>

        </View>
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
    safeAreaHeader: {
        flex: 0,
    },
    centered: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    loadingText: {
        fontSize: 16,
        color: colors.textPrimary,
        marginTop: 16,
    },
    errorText: {
        fontSize: 18,
        color: colors.textPrimary,
        textAlign: "center",
        fontWeight: '600',
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
        paddingBottom: 20,
    },
    header: {
        paddingBottom: 20,
        paddingHorizontal: 20,
        alignItems: 'center',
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
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        paddingVertical: 10,
    },
    backButton: {
        padding: 8,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '600',
        color: colors.textPrimary,
        paddingLeft: width/2 - 63, // Center title
    },
    headerActions: {
        flexDirection: 'row',
        gap: 8,
    },
    editActions: {
        flexDirection: 'row',
        gap: 8,
    },
    editBtn: {
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    saveBtn: {
        backgroundColor: colors.secondary,
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cancelBtn: {
        backgroundColor: colors.surface,
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    profileHeaderContent: {
        alignItems: 'center',
        marginTop: -10,
    },
    profileImageContainer: {
        width: 100,
        height: 100,
        borderRadius: 50,
        overflow: 'hidden',
        borderWidth: 4,
        borderColor: colors.card,
        marginBottom: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 6,
        elevation: 8,
    },
    profileImage: {
        width: '100%',
        height: '100%',
    },
    profileName: {
        fontSize: 22,
        fontWeight: '700',
        color: colors.textPrimary,
        marginTop: 5,
    },
    profileId: {
        fontSize: 14,
        fontWeight: '500',
        color: colors.textSecondary,
        marginTop: 4,
    },
    content: {
        paddingTop: 20,
        paddingHorizontal: 20,
    },
    statsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        backgroundColor: colors.card,
        paddingVertical: 20,
        borderRadius: 20,
        marginBottom: 30,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 5,
    },
    statItem: {
        alignItems: 'center',
        flex: 1,
    },
    statValue: {
        fontSize: 28,
        fontWeight: '800',
        color: colors.textPrimary,
    },
    statLabel: {
        fontSize: 14,
        color: colors.textSecondary,
        fontWeight: '600',
    },
    statDivider: {
        width: 1,
        height: '80%',
        backgroundColor: colors.divider,
        alignSelf: 'center',
    },
    tabContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        backgroundColor: colors.card,
        borderRadius: 12,
        marginBottom: 20,
        padding: 4,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 2,
    },
    tab: {
        flex: 1,
        paddingVertical: 12,
        alignItems: 'center',
        borderRadius: 10,
    },
    activeTab: {
        backgroundColor: colors.primary,
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
        elevation: 4,
    },
    tabText: {
        fontSize: 14,
        fontWeight: '600',
        color: colors.textSecondary,
    },
    activeTabText: {
        color: colors.textPrimary,
    },
    tabContent: {
        paddingBottom: 40,
    },
    card: {
        backgroundColor: colors.card,
        borderRadius: 20,
        marginBottom: 24,
        padding: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 3,
    },
    connectionsCard: {
        backgroundColor: colors.card,
        borderRadius: 20,
        marginBottom: 24,
        padding: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 3,
    },
    connectionsListContainer: {
        paddingHorizontal: 10,
        paddingVertical: 10,
    },
    connectionListItem: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 15,
        paddingHorizontal: 20,
        backgroundColor: colors.surface,
        borderRadius: 16,
        marginBottom: 10,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
        elevation: 2,
    },
    connectionListAvatar: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: colors.divider,
        alignItems: 'center',
        justifyContent: 'center',
    },
    connectionListAvatarText: {
        color: colors.primary,
        fontSize: 20,
        fontWeight: '700',
    },
    connectionListInfo: {
        flex: 1,
        marginLeft: 15,
    },
    connectionListName: {
        fontSize: 16,
        fontWeight: '600',
        color: colors.textPrimary,
    },
    connectionListDept: {
        fontSize: 14,
        color: colors.textSecondary,
    },
    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 20,
        paddingBottom: 16,
        borderBottomWidth: 1,
        borderBottomColor: colors.divider,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: colors.textPrimary,
    },
    sectionContent: {
        fontSize: 16,
        color: colors.textSecondary,
        lineHeight: 24,
        fontWeight: '400',
    },
    skillsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        marginBottom: 8,
    },
    skillPill: {
        backgroundColor: colors.surface,
        borderRadius: 20,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 10,
        marginRight: 8,
        marginBottom: 8,
    },
    skillText: {
        color: colors.primary,
        fontWeight: "600",
        marginRight: 8,
        fontSize: 14,
    },
    removeIcon: {
        marginLeft: 4,
    },
    addSkillRow: {
        flexDirection: "row",
        marginTop: 16,
    },
    skillInput: {
        flex: 1,
        borderWidth: 1,
        borderColor: colors.divider,
        borderRadius: 16,
        padding: 16,
        fontSize: 16,
        backgroundColor: colors.surface,
        color: colors.textPrimary,
        marginRight: 12,
        fontWeight: '500',
    },
    addButton: {
        borderRadius: 16,
        width: 50,
        height: 50,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: colors.primary,
    },
    addButtonText: {
        color: "white",
        fontWeight: "700",
        fontSize: 14,
        textAlign: 'center',
    },
    disabledButton: {
        backgroundColor: colors.divider,
    },
    disabledButtonText: {
        color: colors.textSecondary,
    },
    emptyState: {
        alignItems: "center",
        paddingVertical: 40,
    },
    emptyStateTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: colors.textPrimary,
        marginTop: 16,
        marginBottom: 8,
    },
    emptyStateText: {
        fontSize: 16,
        color: colors.textSecondary,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 24,
    },
    primaryButton: {
        borderRadius: 100,
        backgroundColor: colors.primary,
        paddingVertical: 12,
        paddingHorizontal: 24,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
    },
    primaryButtonText: {
        color: "white",
        fontWeight: "700",
        fontSize: 16,
    },
    clubItem: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: 20,
        borderBottomWidth: 1,
        borderBottomColor: colors.divider,
    },
    clubInfo: {
        flex: 1,
        marginRight: 16,
    },
    clubName: {
        fontSize: 18,
        fontWeight: "700",
        color: colors.textPrimary,
        marginBottom: 6,
    },
    clubJoinedDate: {
        fontSize: 14,
        color: colors.textSecondary,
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
        borderBottomColor: colors.divider,
    },
    projectHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 8,
    },
    projectName: {
        fontWeight: "700",
        color: colors.textPrimary,
        fontSize: 18,
    },
    projectDesc: {
        color: colors.textSecondary,
        fontSize: 15,
        lineHeight: 22,
        marginBottom: 8,
        fontWeight: '400',
    },
    projectDate: {
        color: colors.textSecondary,
        fontSize: 13,
        fontWeight: '500',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.6)",
        justifyContent: "flex-end",
    },
    modalContent: {
        backgroundColor: colors.surface,
        borderTopLeftRadius: 30,
        borderTopRightRadius: 30,
        padding: 24,
        width: "100%",
        maxHeight: height * 0.7,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 24,
    },
    modalCloseButton: {
        padding: 8,
    },
    modalTitle: {
        fontSize: 22,
        fontWeight: "800",
        color: colors.textPrimary,
    },
    input: {
        borderWidth: 1,
        borderColor: colors.divider,
        borderRadius: 16,
        padding: 16,
        fontSize: 16,
        backgroundColor: colors.background,
        color: colors.textPrimary,
        marginBottom: 16,
        fontWeight: '500',
    },
    textArea: {
        height: 120,
        textAlignVertical: 'top',
    },
    modalAddButton: {
        borderRadius: 100,
        backgroundColor: colors.primary,
        paddingVertical: 14,
        alignItems: 'center',
        marginTop: 16,
    },
    modalAddButtonText: {
        color: 'white',
        fontWeight: '700',
        fontSize: 16,
    },
    logoutButton: {
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.divider,
        borderRadius: 20,
        marginTop: 30,
        marginBottom: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 4,
    },
    logoutContent: {
        flexDirection: "row",
        padding: 20,
        alignItems: "center",
        justifyContent: "center",
    },
    logoutButtonText: {
        color: colors.accentRed,
        fontSize: 18,
        fontWeight: "700",
        marginLeft: 12,
    },
    imageModalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.8)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    imageModalBackground: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
    },
    imageModalContent: {
        width: '90%',
        alignItems: 'center',
    },
    largeProfileImage: {
        width: width * 0.8,
        height: width * 0.8,
        borderRadius: width * 0.4,
        marginBottom: 20,
    },
});