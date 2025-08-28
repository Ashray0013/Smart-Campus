import React, { useState, useEffect } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    Image,
    Alert,
    ActivityIndicator,
    Platform,
    StatusBar,
    Modal
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { doc, getDoc, updateDoc, arrayUnion } from 'firebase/firestore';
import { db, auth } from './firebase';
import { Ionicons, MaterialIcons, FontAwesome } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import DateTimePicker from '@react-native-community/datetimepicker';
import { LinearGradient } from 'expo-linear-gradient';

// This function is crucial for handling time zone and date parsing
function convertTimeToISO(timeString, dateString) {
    if (!timeString || !dateString) {
        console.error('Time or date string is missing:', { timeString, dateString });
        return null;
    }
    const sanitizedTimeString = timeString.replace(/\s/g, ' ').trim();
    const [time, period] = sanitizedTimeString.split(' ');
    
    if (!time || !period) {
        console.error('Invalid time string format after sanitization:', timeString);
        return null;
    }
    
    let [hours, minutes] = time.split(':').map(Number);
    
    if (period.toLowerCase() === 'pm' && hours !== 12) {
        hours += 12;
    } else if (period.toLowerCase() === 'am' && hours === 12) {
        hours = 0;
    }
    
    const [year, month, day] = dateString.split('-').map(Number);
    const eventDate = new Date(year, month - 1, day, hours, minutes);
    
    if (isNaN(eventDate.getTime())) {
        console.error('Invalid date created. Check date and time values.');
        return null;
    }
    
    return eventDate.toISOString();
}

export default function EnhancedEvent() {
    const { clubId, eventId } = useLocalSearchParams();
    const [event, setEvent] = useState(null);
    const [club, setClub] = useState(null);
    const [loading, setLoading] = useState(true);
    const [isRegistered, setIsRegistered] = useState(false);
    const [isClubAdmin, setIsClubAdmin] = useState(false);
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [reminderDate, setReminderDate] = useState(new Date());

    const fetchEventDetails = async () => {
        try {
            setLoading(true);
            const clubRef = doc(db, 'clubs', clubId);
            const clubDoc = await getDoc(clubRef);

            if (clubDoc.exists()) {
                const clubData = clubDoc.data();
                setClub(clubData);

                const userId = auth.currentUser?.uid;
                if (userId && clubData.clubMembers?.coordinators?.[userId]) {
                    setIsClubAdmin(true);
                }

                const foundEvent = clubData.clubEvents?.find(e => e.id === eventId);
                if (foundEvent) {
                    setEvent(foundEvent);
                    
                    if (userId && foundEvent.attendees?.some(a => a.userId === userId)) {
                        setIsRegistered(true);
                    }
                } else {
                    Alert.alert('Error', 'Event not found');
                    router.back();
                }
            } else {
                Alert.alert('Error', 'Club not found');
                router.back();
            }
        } catch (error) {
            console.error('Error fetching event details:', error);
            Alert.alert('Error', 'Failed to load event details.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchEventDetails();
    }, [clubId, eventId]);

    const handleRegister = async () => {
        const user = auth.currentUser;
        if (!user) {
            Alert.alert('Login Required', 'Please login to register for events');
            router.push('/login');
            return;
        }

        try {
            const clubRef = doc(db, 'clubs', clubId);
            const updatedEvents = club.clubEvents.map(e => {
                if (e.id === eventId) {
                    return {
                        ...e,
                        attendees: [...(e.attendees || []), {
                            userId: user.uid,
                            name: user.displayName || 'User',
                            email: user.email,
                            registeredAt: new Date().toISOString()
                        }]
                    };
                }
                return e;
            });

            await updateDoc(clubRef, {
                clubEvents: updatedEvents
            });

            setEvent(updatedEvents.find(e => e.id === eventId));
            setIsRegistered(true);
            
            await scheduleNotifications();
            
            Alert.alert('Success', 'You have successfully registered for this event!');
        } catch (error) {
            console.error('Registration error:', error);
            Alert.alert('Error', 'Failed to register for event');
        }
    };

    const handlePostUpdate = () => {
        router.push({
            pathname: `/post-update`,
            params: { clubId, eventId }
        });
    };

    const scheduleNotifications = async () => {
        const eventDate = convertTimeToISO(event.time, event.date);
        if (!eventDate) return;

        const { status } = await Notifications.requestPermissionsAsync();
        if (status !== 'granted') return;

        await Notifications.scheduleNotificationAsync({
            content: {
                title: 'Registration Confirmed',
                body: `You're registered for ${event.name}!`,
                data: { eventId, type: 'registration_confirmation' },
            },
            trigger: null,
        });

        const oneDayBefore = new Date(eventDate);
        oneDayBefore.setDate(oneDayBefore.getDate() - 1);
        
        if (oneDayBefore > new Date()) {
            await Notifications.scheduleNotificationAsync({
                content: {
                    title: 'Upcoming Event Reminder',
                    body: `${event.name} is tomorrow at ${event.time}. Don't miss out!`,
                    data: { eventId, type: 'event_reminder' },
                },
                trigger: { date: oneDayBefore },
            });
        }

        if (showDatePicker && reminderDate > new Date() && reminderDate < new Date(eventDate)) {
            await Notifications.scheduleNotificationAsync({
                content: {
                    title: 'Custom Event Reminder',
                    body: `A friendly reminder for ${event.name}.`,
                    data: { eventId, type: 'custom_reminder' },
                },
                trigger: { date: reminderDate },
            });
            Alert.alert('Reminder Set', 'Your custom reminder has been scheduled.');
        }
    };

    const handleReminderDateChange = (event, selectedDate) => {
        setShowDatePicker(false);
        if (selectedDate && selectedDate > new Date()) {
            setReminderDate(selectedDate);
            Alert.alert(
                'Reminder Selected',
                `Reminder date set to ${selectedDate.toLocaleString()}. It will be scheduled upon event registration.`
            );
        }
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#8b5cf6" />
                    <Text style={styles.loadingText}>Loading event details...</Text>
                </View>
            </SafeAreaView>
        );
    }

    if (!event) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.centered}>
                    <Text style={styles.errorText}>Event not found</Text>
                    <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
                        <Text style={styles.backButtonText}>Go Back</Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        );
    }
    
    const eventDateTimeISO = convertTimeToISO(event.time, event.date);
    const isPastEvent = eventDateTimeISO ? new Date(eventDateTimeISO) < new Date() : true;
    const attendeesCount = event.attendees?.length || 0;
    const eventImage = event.imageUrl;

    return (
        <SafeAreaView style={styles.container}>
            <StatusBar barStyle="light-content" />

            <LinearGradient
                colors={['#1f2937', '#111827']}
                style={styles.headerContainer}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
            >
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={24} color="#f5f5f5" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{club?.clubName}</Text>
            </LinearGradient>

            <ScrollView contentContainerStyle={styles.contentContainer}>
                {eventImage ? (
                    <Image source={{ uri: eventImage }} style={styles.eventImage} />
                ) : (
                    <View style={styles.imagePlaceholder}>
                        <MaterialIcons name="event" size={80} color="#60a5fa" />
                    </View>
                )}

                <View style={styles.mainContentCard}>
                    <Text style={styles.title}>{event.name}</Text>
                    <View style={styles.detailsCard}>
                        <View style={styles.detailRow}>
                            <MaterialIcons name="calendar-today" size={20} color="#94a3b8" />
                            <Text style={styles.detailText}>
                                {new Date(event.date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                            </Text>
                        </View>
                        
                        <View style={styles.detailRow}>
                            <MaterialIcons name="access-time" size={20} color="#94a3b8" />
                            <Text style={styles.detailText}>{event.time}</Text>
                        </View>
                        
                        <View style={styles.detailRow}>
                            <MaterialIcons name="location-on" size={20} color="#94a3b8" />
                            <Text style={styles.detailText}>{event.venue}</Text>
                        </View>
                        
                        {event.organizer && (
                            <View style={styles.detailRow}>
                                <MaterialIcons name="person" size={20} color="#94a3b8" />
                                <Text style={styles.detailText}>Organized by: {event.organizer}</Text>
                            </View>
                        )}
                    </View>
                    
                    {event.description && (
                        <View style={styles.sectionCard}>
                            <Text style={styles.sectionTitle}>About the Event</Text>
                            <Text style={styles.description}>{event.description}</Text>
                        </View>
                    )}

                    {event.aim && (
                        <View style={styles.sectionCard}>
                            <Text style={styles.sectionTitle}>Purpose</Text>
                            <Text style={styles.description}>{event.aim}</Text>
                        </View>
                    )}

                    <View style={styles.sectionCard}>
                        <Text style={styles.sectionTitle}>
                            <Ionicons name="people" size={20} color="#60a5fa" /> {attendeesCount} {attendeesCount === 1 ? 'Person' : 'People'} Registered
                        </Text>
                        {event.attendees?.length > 0 && (
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.attendeesScrollView}>
                                {event.attendees.map((attendee, index) => (
                                    <View key={index} style={styles.attendeeBadge}>
                                        <Text style={styles.attendeeInitial}>
                                            {attendee.name.charAt(0).toUpperCase()}
                                        </Text>
                                    </View>
                                ))}
                            </ScrollView>
                        )}
                    </View>
                    
                    <View style={styles.actionsContainer}>
                        {isPastEvent ? (
                            <View style={styles.pastEventBadge}>
                                <Text style={styles.pastEventText}>This event has ended</Text>
                            </View>
                        ) : isRegistered ? (
                            <View style={styles.registeredContainer}>
                                <Ionicons name="checkmark-circle" size={24} color="#10b981" />
                                <Text style={styles.registeredText}>You're Registered!</Text>
                            </View>
                        ) : (
                            <>
                                <TouchableOpacity 
                                    style={styles.registerButton}
                                    onPress={handleRegister}
                                >
                                    <Text style={styles.registerButtonText}>Register Now</Text>
                                </TouchableOpacity>
                                
                                <TouchableOpacity 
                                    style={styles.reminderButton}
                                    onPress={() => setShowDatePicker(true)}
                                >
                                    <FontAwesome name="bell" size={20} color="#60a5fa" />
                                    <Text style={styles.reminderButtonText}>Set Custom Reminder</Text>
                                </TouchableOpacity>
                                {showDatePicker && (
                                    <DateTimePicker
                                        value={reminderDate}
                                        mode="datetime"
                                        display="default"
                                        onChange={handleReminderDateChange}
                                        minimumDate={new Date()}
                                    />
                                )}
                            </>
                        )}

                        {isClubAdmin && !isPastEvent && (
                            <TouchableOpacity
                                style={styles.adminButton}
                                onPress={handlePostUpdate}
                            >
                                <MaterialIcons name="post-add" size={20} color="#f5f5f5" />
                                <Text style={styles.adminButtonText}>Post an Update</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>
                
                {club?.clubEvents?.filter(e => e.id !== eventId).length > 0 && (
                    <View style={styles.sectionCard}>
                        <Text style={styles.sectionTitle}>You Might Also Like</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.suggestedEventsScroll}>
                            {club.clubEvents.filter(e => e.id !== eventId).slice(0, 3).map(suggestedEvent => (
                                <TouchableOpacity 
                                    key={suggestedEvent.id}
                                    style={styles.suggestedEvent}
                                    onPress={() => router.push(`/event?clubId=${clubId}&eventId=${suggestedEvent.id}`)}
                                >
                                    <View style={styles.suggestedEventImage}>
                                        <MaterialIcons name="event" size={40} color="#60a5fa" />
                                    </View>
                                    <Text style={styles.suggestedEventTitle} numberOfLines={1}>
                                        {suggestedEvent.name}
                                    </Text>
                                    <Text style={styles.suggestedEventDate}>
                                        {new Date(suggestedEvent.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0a0a0a',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#0a0a0a',
    },
    loadingText: {
        marginTop: 16,
        fontSize: 16,
        color: '#a3a3a3',
    },
    centered: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
        backgroundColor: '#0a0a0a',
    },
    errorText: {
        fontSize: 18,
        color: '#f87171',
        marginBottom: 20,
    },
    backButton: {
        padding: 8,
    },
    backButtonText: {
        color: 'white',
        fontSize: 16,
        fontWeight: '600',
    },
    headerContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
        paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight + 10 : 10,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#f5f5f5',
        marginLeft: 12,
    },
    contentContainer: {
        paddingBottom: 40,
        paddingHorizontal: 16,
    },
    eventImage: {
        width: '100%',
        height: 250,
        borderRadius: 16,
        marginTop: 20,
        marginBottom: 20,
        resizeMode: 'cover',
    },
    imagePlaceholder: {
        width: '100%',
        height: 250,
        backgroundColor: '#1c1c1c',
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 20,
        marginBottom: 20,
    },
    mainContentCard: {
        backgroundColor: '#1c1c1c',
        borderRadius: 16,
        padding: 24,
        marginBottom: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 5,
    },
    title: {
        fontSize: 28,
        fontWeight: '800',
        color: '#f5f5f5',
        marginBottom: 16,
    },
    detailsCard: {
        marginBottom: 20,
    },
    detailRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    detailText: {
        fontSize: 16,
        color: '#d4d4d4',
        marginLeft: 16,
    },
    sectionCard: {
        backgroundColor: '#1c1c1c',
        borderRadius: 16,
        padding: 24,
        marginBottom: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 5,
    },
    sectionTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#f5f5f5',
        marginBottom: 12,
    },
    description: {
        fontSize: 16,
        color: '#a3a3a3',
        lineHeight: 24,
    },
    attendeesScrollView: {
        marginTop: 8,
    },
    attendeeBadge: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#333',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 8,
    },
    attendeeInitial: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#60a5fa',
    },
    actionsContainer: {
        marginTop: 16,
        marginBottom: 24,
        gap: 12,
    },
    registerButton: {
        backgroundColor: '#60a5fa',
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.4,
        shadowRadius: 5,
        elevation: 5,
    },
    registerButtonText: {
        color: 'white',
        fontSize: 18,
        fontWeight: '700',
    },
    registeredContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#15803d',
        padding: 16,
        borderRadius: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.4,
        shadowRadius: 5,
        elevation: 5,
    },
    registeredText: {
        fontSize: 18,
        color: '#dcfce7',
        marginLeft: 12,
        fontWeight: '700',
    },
    pastEventBadge: {
        backgroundColor: '#444',
        padding: 16,
        borderRadius: 12,
        alignItems: 'center',
    },
    pastEventText: {
        fontSize: 18,
        color: '#a3a3a3',
        fontWeight: '700',
    },
    suggestedEventsScroll: {
        paddingVertical: 8,
    },
    suggestedEvent: {
        width: 180,
        backgroundColor: '#2a2a2a',
        borderRadius: 12,
        padding: 16,
        marginRight: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
        elevation: 2,
    },
    suggestedEventImage: {
        height: 100,
        backgroundColor: '#333',
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 8,
    },
    suggestedEventTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#f5f5f5',
        marginBottom: 4,
    },
    suggestedEventDate: {
        fontSize: 14,
        color: '#94a3b8',
    },
    reminderButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#2a2a2a',
        padding: 16,
        borderRadius: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.4,
        shadowRadius: 5,
        elevation: 5,
    },
    reminderButtonText: {
        fontSize: 16,
        color: '#60a5fa',
        marginLeft: 12,
        fontWeight: '600',
    },
    adminButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#8b5cf6',
        padding: 16,
        borderRadius: 12,
        marginTop: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.4,
        shadowRadius: 5,
        elevation: 5,
    },
    adminButtonText: {
        color: '#f5f5f5',
        fontSize: 16,
        fontWeight: '700',
        marginLeft: 12,
    },
});