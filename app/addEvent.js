import React, { useState, useEffect } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    ActivityIndicator,
    Alert,
    FlatList,
    StatusBar,
    Platform
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import DateTimePicker from '@react-native-community/datetimepicker';
import { doc, getDoc, updateDoc, arrayUnion, serverTimestamp } from "firebase/firestore";
import { db, auth } from "./firebase";
import { useLocalSearchParams, router } from "expo-router";
import { MaterialIcons, Feather, Ionicons } from "@expo/vector-icons";
import { RefreshControl } from "react-native";
import { LinearGradient } from 'expo-linear-gradient';
import { KeyboardAvoidingView } from "react-native";

export default function AddEvent() {
    const { clubId } = useLocalSearchParams();
    const [clubData, setClubData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [currentTime, setCurrentTime] = useState(new Date());
    const [editingEvent, setEditingEvent] = useState(null);
    const [upcomingEvents, setUpcomingEvents] = useState([]);
    const [pastEvents, setPastEvents] = useState([]);
    const [liveEvents, setLiveEvents] = useState([]);

    const [eventForm, setEventForm] = useState({
        name: "",
        description: "",
        date: new Date(),
        time: new Date(),
        venue: "",
        organizer: "",
        aim: "",
        showDatePicker: false,
        showTimePicker: false
    });

    const fetchClubData = async () => {
        try {
            setRefreshing(true);
            const clubRef = doc(db, "clubs", clubId);
            const clubDoc = await getDoc(clubRef);
            
            if (clubDoc.exists()) {
                const data = clubDoc.data();
                setClubData(data);
                
                const user = auth.currentUser;
                const userMembership = data.clubMembers.members[user?.uid] || 
                                       data.clubMembers.coordinators[user?.uid] || 
                                       data.clubMembers.subcoordinators[user?.uid];
                
                setEventForm(prev => ({
                    ...prev,
                    organizer: userMembership?.name || ""
                }));

                categorizeEvents(data.clubEvents || []);
            } else {
                Alert.alert("Error", "Club not found");
                router.back();
            }
        } catch (error) {
            console.error("Error fetching club data:", error);
            Alert.alert("Error", "Failed to load club data");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const categorizeEvents = (events) => {
        const now = new Date();
        const live = [];
        const upcoming = [];
        const past = [];

        events.forEach(event => {
            const eventDateTime = new Date(`${event.date}T${event.time.replace(/\s(AM|PM)/, "")}`);
            const endDateTime = new Date(eventDateTime.getTime() + 2 * 60 * 60 * 1000); // Assuming events last 2 hours
            
            if (now >= eventDateTime && now <= endDateTime) {
                live.push(event);
            } else if (now < eventDateTime) {
                upcoming.push(event);
            } else {
                past.push(event);
            }
        });
        
        setLiveEvents(live.sort((a,b) => new Date(a.date) - new Date(b.date)));
        setUpcomingEvents(upcoming.sort((a,b) => new Date(a.date) - new Date(b.date)));
        setPastEvents(past.sort((a,b) => new Date(b.date) - new Date(a.date)));
    };

    useEffect(() => {
        if (clubId) {
            fetchClubData();
        }
    }, [clubId]);

    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentTime(new Date());
            if (clubData) {
                categorizeEvents(clubData.clubEvents || []);
            }
        }, 60000); // Update every minute
        return () => clearInterval(interval);
    }, [clubData]);

    const handleDateChange = (event, selectedDate) => {
        setEventForm(prev => ({ ...prev, showDatePicker: false }));
        if (event.type === 'set' && selectedDate) {
            setEventForm(prev => ({
                ...prev,
                date: selectedDate
            }));
        }
    };

    const handleTimeChange = (event, selectedTime) => {
        setEventForm(prev => ({ ...prev, showTimePicker: false }));
        if (event.type === 'set' && selectedTime) {
            setEventForm(prev => ({
                ...prev,
                time: selectedTime
            }));
        }
    };

    const clearForm = () => {
        setEditingEvent(null);
        setEventForm(prev => ({
            ...prev,
            name: "",
            description: "",
            date: new Date(),
            time: new Date(),
            venue: "",
            aim: ""
        }));
    };

    const handleEditPress = (event) => {
        setEditingEvent(event);
        const eventDate = new Date(event.date);
        const eventTime = new Date(`2000-01-01T${event.time}`);
        
        setEventForm({
            name: event.name,
            description: event.description,
            date: eventDate,
            time: eventTime,
            venue: event.venue,
            organizer: event.organizer,
            aim: event.aim,
            showDatePicker: false,
            showTimePicker: false,
        });
    };

    const addEvent = async () => {
        if (!eventForm.name || !eventForm.venue) {
            Alert.alert("Error", "Event name and venue are required");
            return;
        }

        try {
            setLoading(true);

            const newEvent = {
                id: Date.now().toString(),
                name: eventForm.name.trim(),
                description: eventForm.description.trim(),
                date: eventForm.date.toISOString().split('T')[0],
                time: eventForm.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                venue: eventForm.venue.trim(),
                organizer: eventForm.organizer.trim(),
                aim: eventForm.aim.trim(),
                createdAt: new Date().toISOString()
            };

            const clubRef = doc(db, "clubs", clubId);
            await updateDoc(clubRef, {
                clubEvents: arrayUnion(newEvent),
                updatedAt: serverTimestamp()
            });
            
            Alert.alert("Success", "Event added successfully");
            clearForm();
            fetchClubData();
        } catch (error) {
            console.error("Error adding event:", error);
            Alert.alert("Error", "Failed to add event");
        } finally {
            setLoading(false);
        }
    };

    const updateEvent = async () => {
        if (!eventForm.name || !eventForm.venue) {
            Alert.alert("Error", "Event name and venue are required");
            return;
        }
        
        if (!editingEvent) return;

        try {
            setLoading(true);
            const clubRef = doc(db, "clubs", clubId);
            
            const updatedEvent = {
                ...editingEvent,
                name: eventForm.name.trim(),
                description: eventForm.description.trim(),
                date: eventForm.date.toISOString().split('T')[0],
                time: eventForm.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                venue: eventForm.venue.trim(),
                organizer: eventForm.organizer.trim(),
                aim: eventForm.aim.trim(),
            };

            const updatedEventsList = clubData.clubEvents.map(event =>
                event.id === editingEvent.id ? updatedEvent : event
            );
            
            await updateDoc(clubRef, {
                clubEvents: updatedEventsList,
                updatedAt: serverTimestamp()
            });

            Alert.alert("Success", "Event updated successfully");
            clearForm();
            fetchClubData();
        } catch (error) {
            console.error("Error updating event:", error);
            Alert.alert("Error", "Failed to update event");
        } finally {
            setLoading(false);
        }
    };

    const removeEvent = async (eventId) => {
        Alert.alert(
            "Remove Event",
            "Are you sure you want to remove this event?",
            [
                { text: "Cancel", style: "cancel" },
                { 
                    text: "Remove", 
                    onPress: async () => {
                        try {
                            setLoading(true);
                            const clubRef = doc(db, "clubs", clubId);
                            const updatedEvents = clubData.clubEvents.filter(event => event.id !== eventId);
                            
                            await updateDoc(clubRef, {
                                clubEvents: updatedEvents,
                                updatedAt: serverTimestamp()
                            });
        
                            Alert.alert("Success", "Event removed successfully");
                            clearForm();
                            fetchClubData();
                        } catch (error) {
                            console.error("Error removing event:", error);
                            Alert.alert("Error", "Failed to remove event");
                        } finally {
                            setLoading(false);
                        }
                    } 
                }
            ]
        );
    };

    const renderEventItem = ({ item }) => {
        const eventDate = new Date(`${item.date}T${item.time.replace(/\s(AM|PM)/, "")}`);
        const now = currentTime;
        const isPast = eventDate < now;
        const isLive = now >= eventDate && now <= new Date(eventDate.getTime() + 2 * 60 * 60 * 1000);
        const timeDiff = eventDate - now;

        const formatCountdown = (ms) => {
            if (ms < 0) return "";
            const totalSeconds = Math.floor(ms / 1000);
            const days = Math.floor(totalSeconds / (3600 * 24));
            const hours = Math.floor((totalSeconds % (3600 * 24)) / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);

            if (days > 0) return `${days}d ${hours}h`;
            if (hours > 0) return `${hours}h ${minutes}m`;
            return `${minutes}m`;
        };
        
        let statusBadge = isLive ? 'Live' : (isPast ? 'Past' : 'Upcoming');
        let statusColor = isLive ? '#34d399' : (isPast ? '#64748b' : '#3b82f6');
        
        return (
            <View style={[
                styles.eventCard,
                isPast ? styles.pastEvent : styles.futureEvent
            ]}>
                <View style={styles.eventHeader}>
                    <Text style={styles.eventName}>{item.name}</Text>
                    <View style={[styles.statusBadge, { backgroundColor: statusColor }]}>
                        <Text style={styles.statusText}>{statusBadge}</Text>
                    </View>
                </View>
                
                {item.description && (
                    <Text style={styles.eventDescription}>{item.description}</Text>
                )}
                
                <View style={styles.eventDetails}>
                    <View style={styles.detailRow}>
                        <MaterialIcons name="calendar-today" size={14} color="#64748b" />
                        <Text style={styles.detailText}>{new Date(item.date).toLocaleDateString()}</Text>
                    </View>
                    
                    <View style={styles.detailRow}>
                        <MaterialIcons name="access-time" size={14} color="#64748b" />
                        <Text style={styles.detailText}>{item.time}</Text>
                    </View>
                    
                    <View style={styles.detailRow}>
                        <MaterialIcons name="location-on" size={14} color="#64748b" />
                        <Text style={styles.detailText}>{item.venue}</Text>
                    </View>
                    
                    {item.organizer && (
                        <View style={styles.detailRow}>
                            <MaterialIcons name="person" size={14} color="#64748b" />
                            <Text style={styles.detailText}>Organizer: {item.organizer}</Text>
                        </View>
                    )}
                    
                    {item.aim && (
                        <View style={styles.detailRow}>
                            <MaterialIcons name="flag" size={14} color="#64748b" />
                            <Text style={styles.detailText}>Aim: {item.aim}</Text>
                        </View>
                    )}
                </View>

                <View style={styles.eventActions}>
                    <TouchableOpacity style={styles.eventActionButton} onPress={() => handleEditPress(item)}>
                        <Feather name="edit" size={16} color="#6366f1" />
                        <Text style={[styles.eventActionText, { color: '#6366f1' }]}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.eventActionButton} onPress={() => removeEvent(item.id)}>
                        <Feather name="trash-2" size={16} color="#ef4444" />
                        <Text style={[styles.eventActionText, { color: '#ef4444' }]}>Remove</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.loadingContainer}>
                <View style={styles.centered}>
                    <ActivityIndicator size="large" color="#ffffff" />
                    <Text style={styles.loadingText}>Loading club data...</Text>
                </View>
            </SafeAreaView>
        );
    }
    
    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" />
            <LinearGradient
                colors={['#6366f1', '#8b5cf6']}
                style={styles.header}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
            >
                <View style={styles.headerContent}>
                    <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                        <Ionicons name="arrow-back" size={24} color="#ffffff" />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>Add/Manage Events</Text>
                </View>
                <Text style={styles.headerSubtitle}>{clubData?.clubName}</Text>
            </LinearGradient>
            
            <KeyboardAvoidingView 
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
            >
                <ScrollView
                    contentContainerStyle={styles.scrollContainer}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={fetchClubData}
                            colors={["#ffffff"]}
                            tintColor="#ffffff"
                            progressBackgroundColor="#6366f1"
                        />
                    }
                >
                    {/* Event List */}
                    <Text style={styles.sectionTitle}>Club Events</Text>
                    
                    {liveEvents.length > 0 && (
                        <View>
                            <Text style={styles.eventListHeader}>Live Events</Text>
                            <FlatList
                                data={liveEvents}
                                renderItem={renderEventItem}
                                keyExtractor={item => item.id}
                                scrollEnabled={false}
                            />
                        </View>
                    )}

                    {upcomingEvents.length > 0 && (
                        <View>
                            <Text style={styles.eventListHeader}>Upcoming Events</Text>
                            <FlatList
                                data={upcomingEvents}
                                renderItem={renderEventItem}
                                keyExtractor={item => item.id}
                                scrollEnabled={false}
                            />
                        </View>
                    )}
                    
                    {pastEvents.length > 0 && (
                        <View>
                            <Text style={styles.eventListHeader}>Past Events</Text>
                            <FlatList
                                data={pastEvents}
                                renderItem={renderEventItem}
                                keyExtractor={item => item.id}
                                scrollEnabled={false}
                            />
                        </View>
                    )}
                    
                    {clubData?.clubEvents?.length === 0 && (
                        <View style={styles.emptyState}>
                            <MaterialIcons name="event" size={48} color="#cbd5e1" />
                            <Text style={styles.emptyText}>No events yet.</Text>
                        </View>
                    )}

                    {/* Add/Update Event Form */}
                    <Text style={styles.sectionTitle}>{editingEvent ? 'Edit Event' : 'Add New Event'}</Text>
                    
                    <View style={styles.formCard}>
                        <TextInput
                            style={styles.input}
                            placeholder="Event Name *"
                            value={eventForm.name}
                            onChangeText={(text) => setEventForm({...eventForm, name: text})}
                            placeholderTextColor="#9ca3af"
                        />
                        
                        <TextInput
                            style={[styles.input, styles.textArea]}
                            placeholder="Description"
                            value={eventForm.description}
                            onChangeText={(text) => setEventForm({...eventForm, description: text})}
                            multiline
                            placeholderTextColor="#9ca3af"
                        />
                        
                        <View style={styles.datetimeRow}>
                            <TouchableOpacity 
                                style={[styles.input, styles.datetimeInput]}
                                onPress={() => setEventForm({...eventForm, showDatePicker: true})}
                            >
                                <View style={styles.detailRow}>
                                    <MaterialIcons name="calendar-today" size={16} color="#64748b" />
                                    <Text style={styles.detailText}>
                                        {eventForm.date.toLocaleDateString()}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                            
                            <TouchableOpacity 
                                style={[styles.input, styles.datetimeInput]}
                                onPress={() => setEventForm({...eventForm, showTimePicker: true})}
                            >
                                <View style={styles.detailRow}>
                                    <MaterialIcons name="access-time" size={16} color="#64748b" />
                                    <Text style={styles.detailText}>
                                        {eventForm.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        </View>
                        
                        {eventForm.showDatePicker && (
                            <DateTimePicker
                                value={eventForm.date}
                                mode="date"
                                display="default"
                                onChange={handleDateChange}
                            />
                        )}
                        
                        {eventForm.showTimePicker && (
                            <DateTimePicker
                                value={eventForm.time}
                                mode="time"
                                display="default"
                                onChange={handleTimeChange}
                            />
                        )}
                        
                        <TextInput
                            style={styles.input}
                            placeholder="Venue *"
                            value={eventForm.venue}
                            onChangeText={(text) => setEventForm({...eventForm, venue: text})}
                            placeholderTextColor="#9ca3af"
                        />
                        
                        <TextInput
                            style={styles.input}
                            placeholder="Organizer"
                            value={eventForm.organizer}
                            onChangeText={(text) => setEventForm({...eventForm, organizer: text})}
                            placeholderTextColor="#9ca3af"
                        />
                        
                        <TextInput
                            style={styles.input}
                            placeholder="Aim/Purpose"
                            value={eventForm.aim}
                            onChangeText={(text) => setEventForm({...eventForm, aim: text})}
                            placeholderTextColor="#9ca3af"
                        />
                        
                        <View style={styles.buttonContainer}>
                            {editingEvent && (
                                <TouchableOpacity
                                    style={[styles.formButton, styles.cancelButton]}
                                    onPress={clearForm}
                                    disabled={loading}
                                >
                                    <Text style={styles.buttonText}>Cancel</Text>
                                </TouchableOpacity>
                            )}
                            <TouchableOpacity
                                style={[styles.formButton, styles.primaryButton]}
                                onPress={editingEvent ? updateEvent : addEvent}
                                disabled={!eventForm.name || !eventForm.venue || loading}
                            >
                                {loading ? (
                                    <ActivityIndicator color="#fff" />
                                ) : (
                                    <Text style={styles.buttonText}>
                                        {editingEvent ? 'Update Event' : 'Add Event'}
                                    </Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#f8fafc",
    },
    scrollContainer: {
        padding: 20,
        paddingBottom: 24,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#6366f1",
    },
    centered: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    loadingText: {
        marginTop: 16,
        fontSize: 16,
        color: "#ffffff",
        fontWeight: '500',
    },
    header: {
        paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight + 20 : 20,
        paddingBottom: 20,
        paddingHorizontal: 20,
        borderBottomLeftRadius: 30,
        borderBottomRightRadius: 30,
        marginBottom: 20,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 5,
    },
    headerContent: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },
    backButton: {
        padding: 8,
        marginRight: 10,
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: "700",
        color: "#ffffff",
    },
    headerSubtitle: {
        fontSize: 16,
        color: "#e0e7ff",
        marginLeft: 48,
        fontWeight: '500',
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#1e293b",
        marginBottom: 16,
    },
    eventListHeader: {
        fontSize: 18,
        fontWeight: "600",
        color: "#334155",
        marginBottom: 12,
    },
    emptyState: {
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        backgroundColor: "#fff",
        borderRadius: 16,
        marginBottom: 24,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
        elevation: 2,
    },
    emptyText: {
        fontSize: 16,
        color: "#64748b",
        marginTop: 8,
        fontWeight: '500',
    },
    eventsList: {
        paddingBottom: 16,
    },
    eventCard: {
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 20,
        marginBottom: 16,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
        elevation: 2,
        borderLeftWidth: 4,
    },
    pastEvent: {
        borderLeftColor: '#cbd5e1',
        opacity: 0.7,
    },
    futureEvent: {
        borderLeftColor: '#3b82f6',
    },
    eventHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: 'center',
        marginBottom: 8,
    },
    eventName: {
        fontSize: 18,
        fontWeight: "700",
        color: "#1e293b",
        flex: 1,
    },
    statusBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
        marginLeft: 10,
    },
    statusText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: '600',
    },
    eventDescription: {
        fontSize: 14,
        color: "#475569",
        marginBottom: 12,
        lineHeight: 20,
    },
    eventDetails: {
        marginTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#f1f5f9',
        paddingTop: 12,
        gap: 8,
    },
    detailRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    detailText: {
        fontSize: 14,
        color: "#475569",
        marginLeft: 8,
    },
    eventActions: {
        flexDirection: 'row',
        marginTop: 12,
        borderTopWidth: 1,
        borderTopColor: '#f1f5f9',
        paddingTop: 12,
        gap: 20,
    },
    eventActionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    eventActionText: {
        fontSize: 14,
        fontWeight: '600',
    },
    formCard: {
        backgroundColor: "#fff",
        borderRadius: 16,
        padding: 20,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 3,
        elevation: 2,
    },
    input: {
        borderWidth: 1,
        borderColor: "#e2e8f0",
        borderRadius: 8,
        padding: 12,
        marginBottom: 12,
        backgroundColor: "#f8fafc",
        color: "#1e293b",
        fontSize: 16,
    },
    textArea: {
        height: 100,
        textAlignVertical: "top",
    },
    datetimeRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        gap: 12,
        marginBottom: 12,
    },
    datetimeInput: {
        flex: 1,
        justifyContent: "center",
        paddingVertical: 16,
    },
    buttonContainer: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        gap: 10,
        marginTop: 12,
    },
    formButton: {
        borderRadius: 10,
        padding: 16,
        alignItems: "center",
        flex: 1,
    },
    primaryButton: {
        backgroundColor: "#6366f1",
        shadowColor: "#6366f1",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
        elevation: 4,
    },
    cancelButton: {
        backgroundColor: '#cbd5e1',
    },
    buttonText: {
        color: "white",
        fontWeight: "700",
        fontSize: 16,
    },
});