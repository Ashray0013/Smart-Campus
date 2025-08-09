import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  TextInput,
  FlatList,
  Platform
} from "react-native";
import DateTimePicker from '@react-native-community/datetimepicker';
import { 
  doc, getDoc, setDoc, updateDoc 
} from "firebase/firestore";
import { auth, db } from "./firebase";
import { useLocalSearchParams, router } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaView } from "react-native-safe-area-context";
import { FontAwesome5, MaterialIcons, Feather } from "@expo/vector-icons";

export default function Clubs1() {
    const { clubId } = useLocalSearchParams();
    const [loading, setLoading] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [clubPassword, setClubPassword] = useState("");
    const [showPasswordInput, setShowPasswordInput] = useState(false);
    
    // Club form data
    const [clubData, setClubData] = useState({
        clubId: "",
        clubName: "",
        clubDescription: "",
        clubPassword: "",
        clubMembers: [],
        clubAchievements: [],
        clubEvents: [],
        clubPosts: [],
        clubNotifications: [],
        totalMembers: 0,
        foundedDate: new Date().toISOString(),
        coordinator: "",
        subCoordinators: [],
        clubCategory: "",
        newAchievement: "",
        clubEvents: {
            name: "",
            description: "",
            date: new Date(),
            time: new Date(),
            venue: "",
            organizer: "",
            aim: "",
            showDatePicker: false,
            showTimePicker: false
        }
    });

    // Check if user is coordinator of this club
    const [isCoordinator, setIsCoordinator] = useState(false);
    const clubCategories = [
        "🗣️ Advocacy & Social Awareness Clubs",
        "🧘 Cultural, Religious & Spiritual Groups",
        "🎭 Arts & Performance Clubs",
        "🏀 Sports & Recreation Clubs",
        "📰 Media & Publication Groups",
        "🧠 Debate & Public Speaking Clubs",
        "💼 Entrepreneurship & Business Clubs",
        "🤝 Community Service & Volunteering Clubs",
        "🧪 STEM & Innovation Clubs"
    ];

    useEffect(() => {
        if (clubId) {
            fetchClubData();
        }
    }, [clubId]);

    const fetchClubData = async () => {
        try {
            setLoading(true);
            const clubRef = doc(db, "clubs", clubId);
            const clubDoc = await getDoc(clubRef);
            
            if (clubDoc.exists()) {
                const data = clubDoc.data();
                setClubData({
                    ...data,
                    newAchievement: "",
                    clubEvents: {
                        name: "",
                        description: "",
                        date: new Date(),
                        time: new Date(),
                        venue: "",
                        organizer: "",
                        aim: "",
                        showDatePicker: false,
                        showTimePicker: false
                    }
                });
                setIsEditing(true);
                
                const user = auth.currentUser;
                if (user && data.coordinator === user.uid) {
                    setIsCoordinator(true);
                }
            }
        } catch (error) {
            console.error("Error fetching club:", error);
            Alert.alert("Error", "Failed to load club data");
        } finally {
            setLoading(false);
        }
    };

    const verifyClubPassword = async () => {
        if (!clubPassword.trim()) {
            Alert.alert("Error", "Please enter club password");
            return;
        }

        try {
            setLoading(true);
            const clubRef = doc(db, "clubs", clubData.clubId);
            const clubDoc = await getDoc(clubRef);
            
            if (clubDoc.exists()) {
                const data = clubDoc.data();
                if (data.clubPassword === clubPassword) {
                    setClubData({
                        ...data,
                        newAchievement: "",
                        clubEvents: {
                            name: "",
                            description: "",
                            date: new Date(),
                            time: new Date(),
                            venue: "",
                            organizer: "",
                            aim: "",
                            showDatePicker: false,
                            showTimePicker: false
                        }
                    });
                    setIsEditing(true);
                    setShowPasswordInput(false);
                    Alert.alert("Success", "Password verified! You can now edit the club.");
                } else {
                    Alert.alert("Error", "Incorrect password");
                }
            } else {
                Alert.alert("Error", "Club not found");
            }
        } catch (error) {
            console.error("Error verifying password:", error);
            Alert.alert("Error", "Failed to verify password");
        } finally {
            setLoading(false);
        }
    };

    const createClub = async () => {
        if (!clubData.clubName.trim() || !clubData.clubDescription.trim() || !clubData.clubPassword.trim()) {
            Alert.alert("Error", "Please fill in all required fields");
            return;
        }

        try {
            setLoading(true);
            const user = auth.currentUser;
            if (!user) {
                Alert.alert("Error", "Please log in to create a club");
                return;
            }

            const newClubId = `club_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            
            const newClubData = {
                ...clubData,
                clubId: newClubId,
                coordinator: user.uid,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            // Remove temporary fields before saving
            delete newClubData.newAchievement;
            delete newClubData.clubEvents;

            const clubRef = doc(db, "clubs", newClubId);
            await setDoc(clubRef, newClubData);
            
            Alert.alert("Success", "Club created successfully!", [
                { text: "OK", onPress: () => router.back() }
            ]);
        } catch (error) {
            console.error("Error creating club:", error);
            Alert.alert("Error", "Failed to create club");
        } finally {
            setLoading(false);
        }
    };

    const updateClub = async () => {
        if (!clubData.clubName.trim() || !clubData.clubDescription.trim()) {
            Alert.alert("Error", "Please fill in all required fields");
            return;
        }

        try {
            setLoading(true);
            const clubRef = doc(db, "clubs", clubData.clubId);
            
            // Create update data without temporary fields
            const updateData = {...clubData};
            delete updateData.newAchievement;
            delete updateData.clubEvents;
            
            await updateDoc(clubRef, {
                ...updateData,
                updatedAt: new Date().toISOString()
            });
            
            Alert.alert("Success", "Club updated successfully!");
        } catch (error) {
            console.error("Error updating club:", error);
            Alert.alert("Error", "Failed to update club");
        } finally {
            setLoading(false);
        }
    };

    const addAchievement = () => {
        if (clubData.newAchievement && clubData.newAchievement.trim()) {
            setClubData({
                ...clubData,
                clubAchievements: [...clubData.clubAchievements, clubData.newAchievement.trim()],
                newAchievement: ""
            });
        }
    };

    const removeAchievement = (index) => {
        const updatedAchievements = clubData.clubAchievements.filter((_, i) => i !== index);
        setClubData({
            ...clubData,
            clubAchievements: updatedAchievements
        });
    };

    const addEvent = () => {
        if (!clubData.clubEvents.name || !clubData.clubEvents.venue) {
            Alert.alert("Error", "Event name and venue are required");
            return;
        }

        const formattedEvent = {
            name: clubData.clubEvents.name.trim(),
            description: clubData.clubEvents.description.trim(),
            date: clubData.clubEvents.date.toISOString().split('T')[0],
            time: clubData.clubEvents.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            venue: clubData.clubEvents.venue.trim(),
            organizer: clubData.clubEvents.organizer.trim(),
            aim: clubData.clubEvents.aim.trim(),
            id: Date.now().toString()
        };

        setClubData({
            ...clubData,
            clubEvents: [...clubData.clubEvents, formattedEvent],
            clubEvents: {
                name: "",
                description: "",
                date: new Date(),
                time: new Date(),
                venue: "",
                organizer: "",
                aim: "",
                showDatePicker: false,
                showTimePicker: false
            }
        });
    };

    const removeEvent = (id) => {
        setClubData({
            ...clubData,
            clubEvents: clubData.clubEvents.filter(event => event.id !== id)
        });
    };

    const handleDateChange = (event, selectedDate) => {
        const currentDate = selectedDate || clubData.clubEvents.date;
        setClubData({
            ...clubData,
            clubEvents: {
                ...clubData.clubEvents,
                showDatePicker: Platform.OS === 'ios',
                date: currentDate
            }
        });
    };

    const handleTimeChange = (event, selectedTime) => {
        const currentTime = selectedTime || clubData.clubEvents.time;
        setClubData({
            ...clubData,
            clubEvents: {
                ...clubData.clubEvents,
                showTimePicker: Platform.OS === 'ios',
                time: currentTime
            }
        });
    };

    const handleCategoryPress = (item) => {
        setClubData({...clubData, clubCategory: item});
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.centered}>
                    <ActivityIndicator size="large" color="#6366f1" />
                    <Text style={styles.loadingText}>Loading...</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <ScrollView contentContainerStyle={styles.scrollContainer}>
                {/* Header */}
                <View style={styles.header}>
                    <Text style={styles.headerTitle}>
                        {isEditing ? "Edit Club" : "Create New Club"}
                    </Text>
                    <Text style={styles.headerSubtitle}>
                        {isEditing ? "Update club information" : "Set up a new club for your institution"}
                    </Text>
                </View>

                {/* Password Verification for Editing */}
                {clubId && !isEditing && !isCoordinator && (
                    <View style={styles.card}>
                        <Text style={styles.sectionTitle}>Club Password Required</Text>
                        <Text style={styles.sectionContent}>
                            Enter the club password to edit this club's information.
                        </Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Enter club password"
                            value={clubPassword}
                            onChangeText={setClubPassword}
                            secureTextEntry
                            placeholderTextColor="#9ca3af"
                        />
                        <TouchableOpacity 
                            style={styles.primaryButton}
                            onPress={verifyClubPassword}
                            disabled={loading}
                        >
                            <Text style={styles.primaryButtonText}>Verify Password</Text>
                        </TouchableOpacity>
                    </View>
                )}

                {/* Club Form */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Club Information</Text>
                    
                    <TextInput
                        style={styles.input}
                        placeholder="Club Name *"
                        value={clubData.clubName}
                        onChangeText={(text) => setClubData({...clubData, clubName: text})}
                        placeholderTextColor="#9ca3af"
                    />
                    
                    <TextInput
                        style={[styles.input, styles.textArea]}
                        placeholder="Club Description *"
                        value={clubData.clubDescription}
                        onChangeText={(text) => setClubData({...clubData, clubDescription: text})}
                        multiline
                        placeholderTextColor="#9ca3af"
                    />
                    
                    {!isEditing && (
                        <TextInput
                            style={styles.input}
                            placeholder="Club Password *"
                            value={clubData.clubPassword}
                            onChangeText={(text) => setClubData({...clubData, clubPassword: text})}
                            secureTextEntry
                            placeholderTextColor="#9ca3af"
                        />
                    )}
                </View>

                {/* Club Category Section */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Club Category</Text>
                    <FlatList
                        data={clubCategories}
                        renderItem={({item}) => (
                            <TouchableOpacity 
                                style={[
                                    styles.categoryItem,
                                    clubData.clubCategory === item && styles.selectedCategoryItem
                                ]}
                                onPress={() => handleCategoryPress(item)}
                                activeOpacity={0.7}
                            >
                                <Text style={[
                                    styles.categoryText,
                                    clubData.clubCategory === item && styles.selectedCategoryText
                                ]}>
                                    {item}
                                </Text>
                            </TouchableOpacity>
                        )}
                        keyExtractor={(item) => item}
                        horizontal
                        showsHorizontalScrollIndicator={true}
                        contentContainerStyle={styles.categoryList}
                    />
                </View>

                {/* Achievements Section */}
                <View style={styles.card}>
                    <Text style={styles.sectionTitle}>Achievements</Text>
                    
                    {clubData.clubAchievements.map((achievement, index) => (
                        <View key={index} style={styles.achievementItem}>
                            <Text style={styles.achievementText}>{achievement}</Text>
                            <TouchableOpacity 
                                onPress={() => removeAchievement(index)}
                                style={styles.removeButton}
                            >
                                <Feather name="x" size={16} color="#ef4444" />
                            </TouchableOpacity>
                        </View>
                    ))}
                    
                    <View style={styles.addAchievementRow}>
                        <TextInput
                            style={styles.achievementInput}
                            placeholder="Add achievement"
                            value={clubData.newAchievement || ""}
                            onChangeText={(text) => setClubData({...clubData, newAchievement: text})}
                            placeholderTextColor="#9ca3af"
                        />
                        <TouchableOpacity 
                            style={styles.addButton}
                            onPress={addAchievement}
                            disabled={!clubData.newAchievement?.trim()}
                        >
                            <Text style={styles.addButtonText}>Add</Text>
                        </TouchableOpacity>
                    </View>
                </View>

               
                    

                {/* Action Buttons */}
                <View style={styles.actionButtons}>
                    {isEditing ? (
                        <TouchableOpacity 
                            style={styles.primaryButton}
                            onPress={updateClub}
                            disabled={loading}
                        >
                            <Text style={styles.primaryButtonText}>Update Club</Text>
                        </TouchableOpacity>
                    ) : (
                        <TouchableOpacity 
                            style={styles.primaryButton}
                            onPress={createClub}
                            disabled={loading}
                        >
                            <Text style={styles.primaryButtonText}>Create Club</Text>
                        </TouchableOpacity>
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
    scrollContainer: {
        padding: 16,
        paddingBottom: 32,
    },
    header: {
        marginBottom: 24,
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: "600",
        color: "#1e293b",
        marginBottom: 8,
    },
    headerSubtitle: {
        fontSize: 16,
        color: "#64748b",
    },
    card: {
        backgroundColor: "white",
        borderRadius: 12,
        padding: 20,
        marginBottom: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
        elevation: 2,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: "600",
        color: "#1e293b",
        marginBottom: 16,
    },
    input: {
        borderWidth: 1,
        borderColor: "#e2e8f0",
        borderRadius: 8,
        padding: 12,
        fontSize: 15,
        backgroundColor: "#f8fafc",
        color: "#1e293b",
        marginBottom: 12,
    },
    textArea: {
        height: 100,
        textAlignVertical: 'top',
    },
    primaryButton: {
        backgroundColor: "#6366f1",
        borderRadius: 8,
        padding: 14,
        alignItems: "center",
        marginTop: 8,
    },
    primaryButtonText: {
        color: "white",
        fontWeight: "600",
        fontSize: 16,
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
    categoryList: {
        paddingVertical: 8,
    },
    categoryItem: {
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 8,
        marginRight: 8,
        backgroundColor: "#f1f5f9",
        borderWidth: 1,
        borderColor: "#e2e8f0",
    },
    selectedCategoryItem: {
        backgroundColor: "#6366f1",
        borderColor: "#6366f1",
    },
    categoryText: {
        fontSize: 14,
        color: "#334155",
        fontWeight: "500",
    },
    selectedCategoryText: {
        color: "white",
        fontWeight: "600",
    },
    achievementItem: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: 8,
        paddingHorizontal: 12,
        backgroundColor: "#f1f5f9",
        borderRadius: 8,
        marginBottom: 8,
    },
    achievementText: {
        flex: 1,
        fontSize: 14,
        color: "#334155",
    },
    removeButton: {
        padding: 4,
    },
    addAchievementRow: {
        flexDirection: "row",
        marginTop: 8,
    },
    achievementInput: {
        flex: 1,
        borderWidth: 1,
        borderColor: "#e2e8f0",
        borderRadius: 8,
        padding: 12,
        fontSize: 15,
        backgroundColor: "#f8fafc",
        color: "#1e293b",
        marginRight: 8,
    },
    addButton: {
        backgroundColor: "#6366f1",
        borderRadius: 8,
        padding: 12,
        minWidth: 80,
        alignItems: "center",
        justifyContent: "center",
    },
    addButtonText: {
        color: "white",
        fontWeight: "600",
    },
    actionButtons: {
        marginTop: 16,
    },
    /* New Event Styles */
    eventItem: {
        backgroundColor: "#f1f5f9",
        borderRadius: 8,
        padding: 12,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: "#e2e8f0",
    },
    eventHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginBottom: 8,
    },
    eventName: {
        fontSize: 16,
        fontWeight: "600",
        color: "#1e293b",
    },
    eventText: {
        fontSize: 14,
        color: "#475569",
        marginBottom: 8,
    },
    eventDetails: {
        marginTop: 4,
    },
    eventDetail: {
        fontSize: 13,
        color: "#64748b",
        marginBottom: 4,
    },
    datetimeRow: {
        flexDirection: "row",
        justifyContent: "space-between",
    },
    datetimeInput: {
        width: "48%",
    },
});