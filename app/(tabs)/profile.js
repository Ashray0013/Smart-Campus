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
    const [showConnectionModal, setShowConnectionModal] = useState(false);
    const [selectedConnection, setSelectedConnection] = useState(null);
    const [activeTab, setActiveTab] = useState('about');
    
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
    
    const viewConnectionProfile = (connection) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setSelectedConnection(connection);
        setShowConnectionModal(true);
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
                <StatusBar barStyle="light-content" backgroundColor="#1a1a2e" />
                <View style={styles.centered}>
                    <View style={styles.loadingSpinner}>
                        <ActivityIndicator size="large" color="#00d4ff" />
                    </View>
                    <Text style={styles.loadingText}>Loading profile...</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (!profile) {
        return (
            <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
                <StatusBar barStyle="light-content" backgroundColor="#1a1a2e" />
                <View style={styles.centered}>
                    <Text style={styles.errorText}>No profile data found</Text>
                </View>
            </SafeAreaView>
        );
    }

    const currentProfile = isEditing ? editedProfile : profile;
    const fullName = `${currentProfile.firstName || ""} ${currentProfile.lastName || ""}`.trim();
    const initials = fullName.split(' ').map(n => n[0]).join('');

    const getDesignationColor = (designation) => {
        switch (designation) {
            case 'coordinator': return '#ff6b6b';
            case 'sub-coordinator': return '#ffa726';
            case 'member': return '#2563eb';
            default: return '#8e8e93';
        }
    };

    const renderConnectionItem = ({ item }) => (
        <TouchableOpacity 
            style={styles.connectionItem}
            onPress={() => viewConnectionProfile(item)}
            activeOpacity={0.8}
        >
            <View style={styles.connectionCard}>
                <View style={styles.connectionAvatar}>
                    <Text style={styles.connectionAvatarText}>
                        {`${item.firstName?.[0] || ''}${item.lastName?.[0] || ''}`}
                    </Text>
                </View>
                <Text style={styles.connectionName} numberOfLines={1}>
                    {`${item.firstName || ''} ${item.lastName || ''}`.trim()}
                </Text>
                <Text style={styles.connectionDept} numberOfLines={1}>
                    {item.department || 'Member'}
                </Text>
            </View>
        </TouchableOpacity>
    );

    return (
        <View style={styles.container}>
            <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
            
            <ScrollView
                style={styles.scrollView}
                contentContainerStyle={styles.scrollContent}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        colors={["#2563eb"]}
                        tintColor="#2563eb"
                    />
                }
                showsVerticalScrollIndicator={false}
            >
                <SafeAreaView edges={['top', 'left', 'right']} style={styles.safeArea}>
                    {/* Header - Now inside ScrollView */}
                    <View style={[styles.header, { paddingTop: insets.top }]}>
                        <View style={styles.headerContent}>
                            {/* Profile Image and Info */}
                            <View style={styles.profileSummary}>
                                <View style={styles.profileImageContainer}>
                                    <Image 
                                        source={profileImage}
                                        style={styles.profileImage}
                                        resizeMode="cover"
                                    />
                                </View>
                                <View style={styles.profileInfo}>
                                    <Text style={styles.profileName}>{fullName}</Text>
                                    <Text style={styles.profileTitle}>{currentProfile.department || 'Member'}</Text>
                                    <Text style={styles.profileEmail}>{currentProfile.email || 'Email not provided'}</Text>
                                </View>
                            </View>
                            
                            {/* Edit Button */}
                            <View style={styles.headerActions}>
                                {isEditing ? (
                                    <View style={styles.editActions}>
                                        <TouchableOpacity style={styles.cancelBtn} onPress={handleCancel} activeOpacity={0.7}>
                                            <Feather name="x" size={20} color="#ff6b6b" />
                                        </TouchableOpacity>
                                        <TouchableOpacity style={styles.saveBtn} onPress={handleSave} activeOpacity={0.7}>
                                            <Feather name="check" size={20} color="white" />
                                        </TouchableOpacity>
                                    </View>
                                ) : (
                                    <TouchableOpacity style={styles.editBtn} onPress={() => setIsEditing(true)} activeOpacity={0.7}>
                                        <Feather name="edit-2" size={20} color="#2563eb" />
                                    </TouchableOpacity>
                                )}
                            </View>
                        </View>
                    </View>

                    {/* Content */}
                    <View style={styles.content}>
                        {/* Stats Container */}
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
                                    style={styles.tab}
                                    onPress={() => handleTabPress(tab)}
                                    activeOpacity={0.8}
                                >
                                    <Text style={[styles.tabText, activeTab === tab && styles.activeTabText]}>
                                        {tab.charAt(0).toUpperCase() + tab.slice(1)}
                                    </Text>
                                    {activeTab === tab && <View style={styles.activeTabIndicator} />}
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
                                                placeholderTextColor="#8e8e93"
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
                                                            <Feather name="x" size={14} color="#ff6b6b" style={styles.removeIcon} />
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
                                                    placeholderTextColor="#8e8e93"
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
                                                    <Text style={[styles.addButtonText, !newSkill.trim() && styles.disabledButtonText]}>Add</Text>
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
                                                <MaterialCommunityIcons name="account-multiple-outline" size={48} color="#d1d1d6" />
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
                                                    onPress={() => router.push(`/clubs?clubId=${club.clubId}`)}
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
                                        </View>
                                        {(currentProfile.projects || []).length === 0 ? (
                                            <View style={styles.emptyState}>
                                                <MaterialCommunityIcons name="briefcase-outline" size={48} color="#d1d1d6" />
                                                <Text style={styles.emptyStateTitle}>No projects yet</Text>
                                                <Text style={styles.emptyStateText}>Showcase your work and achievements</Text>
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
                                                                <Feather name="trash-2" size={16} color="#ff6b6b" />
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
                                        {isEditing && (
                                            <TouchableOpacity
                                                style={styles.primaryButton}
                                                onPress={() => setIsModalVisible(true)}
                                                activeOpacity={0.8}
                                            >
                                                <View style={styles.primaryButtonContent}>
                                                    <MaterialCommunityIcons name="plus" size={20} color="#ffffff" />
                                                    <Text style={styles.primaryButtonText}>Add Project</Text>
                                                </View>
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                </>
                            )}

                            {activeTab === 'connections' && (
                                <View style={styles.connectionsCard}>
                                    {connections.length > 0 ? (
                                        <FlatList
                                            data={connections}
                                            renderItem={renderConnectionItem}
                                            keyExtractor={item => item.id}
                                            numColumns={2}
                                            scrollEnabled={false}
                                            contentContainerStyle={styles.connectionsList}
                                            columnWrapperStyle={styles.connectionsRow}
                                        />
                                    ) : (
                                        <View style={styles.emptyState}>
                                            <MaterialCommunityIcons name="account-group-outline" size={64} color="#d1d1d6" />
                                            <Text style={styles.emptyStateTitle}>No connections yet</Text>
                                            <Text style={styles.emptyStateText}>
                                                Start connecting with others to build your network
                                            </Text>
                                        </View>
                                    )}
                                </View>
                            )}

                            {activeTab === 'activity' && (
                                <View style={styles.card}>
                                    <View style={styles.emptyState}>
                                        <MaterialCommunityIcons name="chart-line" size={64} color="#d1d1d6" />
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
                                <MaterialCommunityIcons name="logout" size={24} color="#ff6b6b" />
                                <Text style={styles.logoutButtonText}>Sign Out</Text>
                            </View>
                        </TouchableOpacity>
                    </View>
                </SafeAreaView>
            </ScrollView>

            {/* Add Project Modal */}
            <Modal visible={isModalVisible} transparent={true} animationType="fade">
                <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                    <View style={styles.modalOverlay}>
                        <View style={styles.modalContent}>
                            <View style={styles.modalBody}>
                                <Text style={styles.modalTitle}>Add New Project</Text>
                                <TextInput
                                    style={styles.input}
                                    placeholder="Project Name"
                                    placeholderTextColor="#8e8e93"
                                    value={newProject}
                                    onChangeText={setNewProject}
                                />
                                <TextInput
                                    style={[styles.input, styles.textArea]}
                                    placeholder="Project Description"
                                    placeholderTextColor="#8e8e93"
                                    value={newProjectDescription}
                                    onChangeText={setNewProjectDescription}
                                    multiline
                                />
                                <View style={styles.modalButtons}>
                                    <TouchableOpacity
                                        style={styles.secondaryButton}
                                        onPress={() => {
                                            setIsModalVisible(false);
                                            setNewProject("");
                                            setNewProjectDescription("");
                                        }}
                                        activeOpacity={0.8}
                                    >
                                        <Text style={styles.secondaryButtonText}>Cancel</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.primaryButton, {flex: 1, marginLeft: 12}, !newProject.trim() && styles.disabledButton]}
                                        onPress={addProject}
                                        activeOpacity={0.8}
                                        disabled={!newProject.trim()}
                                    >
                                        <View style={styles.primaryButtonContent}>
                                            <Text style={styles.primaryButtonText}>Add Project</Text>
                                        </View>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </View>
                    </View>
                </TouchableWithoutFeedback>
            </Modal>

            {/* Connection Modal */}
            <Modal
                visible={showConnectionModal}
                transparent={true}
                animationType="slide"
                onRequestClose={() => setShowConnectionModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContainer}>
                        {selectedConnection && (
                            <View style={styles.modalBody}>
                                <View style={styles.modalHeader}>
                                    <Text style={styles.modalTitle}>Connection</Text>
                                    <TouchableOpacity onPress={() => setShowConnectionModal(false)}>
                                        <MaterialCommunityIcons name="close" size={24} color="#8e8e93" />
                                    </TouchableOpacity>
                                </View>
                                <View style={styles.modalAvatarContainer}>
                                    <View style={styles.modalAvatar}>
                                        <Text style={styles.modalAvatarText}>
                                            {`${selectedConnection.firstName?.[0] || ''}${selectedConnection.lastName?.[0] || ''}`}
                                        </Text>
                                    </View>
                                    <Text style={styles.modalConnectionName}>
                                        {`${selectedConnection.firstName || ''} ${selectedConnection.lastName || ''}`.trim()}
                                    </Text>
                                    <Text style={styles.modalConnectionTitle}>
                                        {selectedConnection.department || 'Member'}
                                    </Text>
                                </View>
                                <View style={styles.modalButtons}>
                                    <TouchableOpacity
                                        style={styles.secondaryButton}
                                        onPress={() => {
                                            router.push(`/chat/${selectedConnection.id}`);
                                            setShowConnectionModal(false);
                                        }}
                                        activeOpacity={0.8}
                                    >
                                        <Text style={styles.secondaryButtonText}>Message</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.primaryButton, {flex: 1, marginLeft: 12}]}
                                        onPress={() => {
                                            router.push(`/visitProfile?userId=${selectedConnection.id}`);
                                            setShowConnectionModal(false);
                                        }}
                                        activeOpacity={0.8}
                                    >
                                        <View style={styles.primaryButtonContent}>
                                            <Text style={styles.primaryButtonText}>View Profile</Text>
                                        </View>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}
                    </View>
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#f4f6f8",
    },
    loadingContainer: {
        flex: 1,
        backgroundColor: "#2563eb",
    },
    safeArea: {
        flex: 1,
    },
    centered: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    loadingSpinner: {
        padding: 20,
        borderRadius: 20,
        backgroundColor: 'rgba(255, 255, 255, 0.2)',
        marginBottom: 20,
    },
    loadingText: {
        fontSize: 18,
        color: "#ffffff",
        fontWeight: '600',
    },
    errorText: {
        fontSize: 18,
        color: "#ff6b6b",
        textAlign: "center",
        fontWeight: '600',
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
    },
    header: {
        backgroundColor: "#ffffff",
        paddingBottom: 20,
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
        paddingHorizontal: 20,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 5,
    },
    headerContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
    },
    profileSummary: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    profileImageContainer: {
        width: 80,
        height: 80,
        borderRadius: 40,
        overflow: 'hidden',
        borderWidth: 3,
        borderColor: '#ffffff',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
        elevation: 6,
    },
    profileImage: {
        width: '100%',
        height: '100%',
    },
    profileInfo: {
        marginLeft: 16,
    },
    profileName: {
        fontSize: 22,
        fontWeight: '800',
        color: '#1a1a2e',
        marginBottom: 2,
    },
    profileTitle: {
        fontSize: 16,
        color: '#2563eb',
        fontWeight: '600',
        marginBottom: 4,
    },
    profileEmail: {
        fontSize: 14,
        color: '#8e8e93',
        fontWeight: '500',
    },
    headerActions: {
        position: 'absolute',
        top: 20,
        right: 0,
    },
    editActions: {
        flexDirection: 'row',
        gap: 8,
    },
    editBtn: {
        backgroundColor: '#e0e7ff',
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    saveBtn: {
        backgroundColor: '#10b981',
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cancelBtn: {
        backgroundColor: '#fee2e2',
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
    },
    content: {
        paddingHorizontal: 20,
        paddingTop: 20,
        paddingBottom: 20,
    },
    statsContainer: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        backgroundColor: 'white',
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
        color: '#1a1a2e',
    },
    statLabel: {
        fontSize: 14,
        color: '#8e8e93',
        fontWeight: '600',
    },
    statDivider: {
        width: 1,
        height: '80%',
        backgroundColor: '#e5e5ea',
        alignSelf: 'center',
    },
    tabContainer: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        backgroundColor: '#e5e5ea',
        borderRadius: 12,
        marginBottom: 20,
        padding: 4,
    },
    tab: {
        flex: 1,
        paddingVertical: 12,
        alignItems: 'center',
    },
    tabText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#8e8e93',
    },
    activeTabText: {
        color: '#2563eb',
    },
    activeTabIndicator: {
        position: 'absolute',
        bottom: -4,
        height: 3,
        width: '60%',
        backgroundColor: '#2563eb',
        borderRadius: 2,
    },
    tabContent: {
        paddingBottom: 40,
    },
    card: {
        backgroundColor: 'white',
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
        backgroundColor: 'white',
        borderRadius: 20,
        marginBottom: 24,
        padding: 16,
        shadowColor: '#000',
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
    },
    sectionContent: {
        fontSize: 16,
        color: "#4a4a4a",
        lineHeight: 24,
        fontWeight: '400',
    },
    connectionsRow: {
        justifyContent: 'space-between',
    },
    connectionsList: {
        paddingBottom: 16,
    },
    connectionItem: {
        width: (width - 60) / 2,
        marginBottom: 12,
    },
    connectionCard: {
        backgroundColor: '#ffffff',
        borderRadius: 16,
        padding: 16,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#e5e5ea',
    },
    connectionAvatar: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: '#2563eb',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    connectionAvatarText: {
        color: '#ffffff',
        fontSize: 24,
        fontWeight: '800',
    },
    connectionName: {
        fontSize: 14,
        textAlign: 'center',
        color: '#1a1a2e',
        fontWeight: '600',
        marginBottom: 4,
    },
    connectionDept: {
        fontSize: 12,
        textAlign: 'center',
        color: '#8e8e93',
        fontWeight: '500',
    },
    skillsRow: {
        flexDirection: "row",
        flexWrap: "wrap",
        marginBottom: 8,
    },
    skillPill: {
        backgroundColor: '#e0e7ff',
        borderRadius: 20,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 10,
        marginRight: 8,
        marginBottom: 8,
    },
    skillText: {
        color: "#2563eb",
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
        borderColor: "#e5e5ea",
        borderRadius: 16,
        padding: 16,
        fontSize: 16,
        backgroundColor: "#ffffff",
        color: "#1a1a2e",
        marginRight: 12,
        fontWeight: '500',
    },
    addButton: {
        borderRadius: 16,
        minWidth: 80,
        justifyContent: 'center',
        backgroundColor: '#2563eb',
    },
    addButtonText: {
        color: "white",
        fontWeight: "700",
        fontSize: 14,
        textAlign: 'center',
    },
    disabledButton: {
        backgroundColor: '#c7d2fe',
    },
    disabledButtonText: {
        color: '#ffffff',
    },
    emptyState: {
        alignItems: "center",
        paddingVertical: 40,
    },
    emptyStateTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#1a1a2e',
        marginTop: 16,
        marginBottom: 8,
    },
    emptyStateText: {
        fontSize: 16,
        color: '#8e8e93',
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 24,
    },
    primaryButton: {
        borderRadius: 100,
        backgroundColor: '#2563eb',
    },
    primaryButtonContent: {
        flexDirection: 'row',
        alignItems: "center",
        justifyContent: "center",
        padding: 8,
        paddingTop: 11,
        paddingRight: 8,
        paddingLeft:0
    },
    primaryButtonText: {
        color: "white",
        fontWeight: "700",
        fontSize: 14,
        marginLeft: 8,
    },
    clubItem: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: 20,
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
    projectHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 8,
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
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.6)",
        justifyContent: "center",
        alignItems: "center",
        padding: 20,
    },
    modalContent: {
        backgroundColor: '#ffffff',
        borderRadius: 24,
        width: "100%",
        maxWidth: 400,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.1,
        shadowRadius: 16,
        elevation: 8,
    },
    modalContainer: {
        backgroundColor: '#ffffff',
        borderRadius: 24,
        width: '100%',
        height: '45%',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.1,
        shadowRadius: 16,
        elevation: 8,
    },
    modalBody: {
        padding: 20,
    },
    modalTitle: {
        fontSize: 20,
        fontWeight: "800",
        color: "#1a1a2e",
        marginBottom: 24,
        textAlign: "center",
    },
    input: {
        borderWidth: 1,
        borderColor: "#e5e5ea",
        borderRadius: 16,
        padding: 16,
        fontSize: 16,
        backgroundColor: "#f8fafc",
        color: "#1a1a2e",
        marginBottom: 16,
        fontWeight: '500',
    },
    textArea: {
        height: 120,
        textAlignVertical: 'top',
    },
    modalButtons: {
        borderRadius: 16,
        backgroundColor: "#ffffff",
        flexDirection: "row",
        marginTop: 15,
    },
    secondaryButton: {
        backgroundColor: "#f1f5f9",
        borderRadius: 100,
        padding: 8,
        paddingTop: 11,
        alignItems: "center",
        flex: 1,
    },
    secondaryButtonText: {
        color: "#8e8e93",
        fontWeight: "700",
        fontSize: 14,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 24,
    },
    modalAvatarContainer: {
        alignItems: 'center',
    },
    modalAvatar: {
        width: 70,
        height: 70,
        borderRadius: 35,
        backgroundColor: '#2563eb',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 20,
    },
    modalAvatarText: {
        color: '#ffffff',
        fontSize: 26,
        fontWeight: '800',
    },
    modalConnectionName: {
        fontSize: 24,
        fontWeight: '800',
        color: '#1a1a2e',
        marginBottom: 6,
    },
    modalConnectionTitle: {
        fontSize: 12,
        color: '#8e8e93',
        fontWeight: '600',
    },
    logoutButton: {
        backgroundColor: "#ffffff",
        borderWidth: 1,
        borderColor: "#fecaca",
        borderRadius: 20,
        marginTop: 30,
        shadowColor: '#ff6b6b',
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
        color: "#ff6b6b",
        fontSize: 18,
        fontWeight: "700",
        marginLeft: 12,
    },
});
