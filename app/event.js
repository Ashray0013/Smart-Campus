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
  StatusBar
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { doc, getDoc, updateDoc, arrayUnion } from 'firebase/firestore';
import { db, auth } from './firebase';
import { Ionicons, MaterialIcons, FontAwesome } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import DateTimePicker from '@react-native-community/datetimepicker';

// Corrected convertTimeToISO function for robust date parsing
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
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [reminderDate, setReminderDate] = useState(new Date());

  useEffect(() => {
    const fetchEventDetails = async () => {
      try {
        setLoading(true);
        const clubRef = doc(db, 'clubs', clubId);
        const clubDoc = await getDoc(clubRef);

        if (clubDoc.exists()) {
          const clubData = clubDoc.data();
          setClub(clubData);
          
          const foundEvent = clubData.clubEvents?.find(e => e.id === eventId);
          if (foundEvent) {
            setEvent(foundEvent);
            
            if (auth.currentUser && foundEvent.attendees?.some(a => a.userId === auth.currentUser.uid)) {
              setIsRegistered(true);
            }
          } else {
            Alert.alert('Error', 'Event not found');
            router.back();
          }
        }
      } catch (error) {
        console.error('Error:', error);
        Alert.alert('Error', 'Failed to load event');
      } finally {
        setLoading(false);
      }
    };
    fetchEventDetails();
  }, [clubId, eventId]);

  const handleRegister = async () => {
    try {
      const user = auth.currentUser;
      if (!user) {
        Alert.alert('Login Required', 'Please login to register for events');
        router.push('/login');
        return;
      }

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

  const scheduleNotifications = async () => {
    const eventDate = new Date(`${event.date}T${event.time}`);
    
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Registration Confirmed',
        body: `You're registered for ${event.name}`,
        data: { eventId },
      },
      trigger: null,
    });

    const reminderTime = new Date(eventDate);
    reminderTime.setDate(reminderTime.getDate() - 1);
    
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Event Reminder',
        body: `${event.name} is tomorrow at ${event.time}`,
        data: { eventId },
      },
      trigger: { date: reminderTime },
    });

    if (reminderDate < eventDate) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: 'Event Reminder',
          body: `Don't forget about ${event.name}`,
          data: { eventId },
        },
        trigger: { date: reminderDate },
      });
    }
  };

  const handleReminderDateChange = (event, selectedDate) => {
    if (event && event.type === 'dismissed') {
      setShowDatePicker(false);
      return;
    }
    setShowDatePicker(false);
    if (selectedDate) {
      setReminderDate(selectedDate);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366f1" />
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

  return (
    <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" />
      <ScrollView contentContainerStyle={styles.contentContainer}>
        {/* Event Header */}
        <View style={styles.header}>
          <Text style={styles.clubName}>{club?.clubName}</Text>
          <Text style={styles.title}>{event.name}</Text>
        </View>

        {/* Event Details Card */}
        <View style={styles.detailsCard}>
          <View style={styles.detailRow}>
            <MaterialIcons name="calendar-today" size={24} color="#2563eb" />
            <Text style={styles.detailText}>
              {event.date ? new Date(event.date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : 'N/A'}
            </Text>
          </View>
          
          <View style={styles.detailRow}>
            <MaterialIcons name="access-time" size={24} color="#2563eb" />
            <Text style={styles.detailText}>{event.time}</Text>
          </View>
          
          <View style={styles.detailRow}>
            <MaterialIcons name="location-on" size={24} color="#2563eb" />
            <Text style={styles.detailText}>{event.venue}</Text>
          </View>
          
          {event.organizer && (
            <View style={styles.detailRow}>
              <MaterialIcons name="person" size={24} color="#2563eb" />
              <Text style={styles.detailText}>Organized by: {event.organizer}</Text>
            </View>
          )}
        </View>
        
        {/* Image Placeholder or Image */}
        <View style={styles.imagePlaceholder}>
          <MaterialIcons name="event" size={80} color="#6366f1" />
        </View>

        {/* Description */}
        {event.description && (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>About the Event</Text>
            <Text style={styles.description}>{event.description}</Text>
          </View>
        )}

        {/* Purpose */}
        {event.aim && (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>Purpose</Text>
            <Text style={styles.description}>{event.aim}</Text>
          </View>
        )}

        {/* Attendees */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>
            {attendeesCount} {attendeesCount === 1 ? 'Person' : 'People'} Registered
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

        {/* Action Buttons */}
        <View style={styles.actionsContainer}>
          {!isPastEvent ? (
            isRegistered ? (
              <View style={styles.registeredContainer}>
                <Ionicons name="checkmark-circle" size={24} color="#10b981" />
                <Text style={styles.registeredText}>You're Registered!</Text>
              </View>
            ) : (
              <>
                <TouchableOpacity 
                  style={styles.registerButton}
                  onPress={handleRegister}
                  disabled={isRegistered}
                >
                  <Text style={styles.registerButtonText}>Register Now</Text>
                </TouchableOpacity>
                <View style={styles.reminderSection}>
                  <TouchableOpacity 
                    style={styles.reminderButton}
                    onPress={() => setShowDatePicker(true)}
                  >
                    <FontAwesome name="bell" size={20} color="#2563eb" />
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
                </View>
              </>
            )
          ) : (
            <View style={styles.pastEventBadge}>
              <Text style={styles.pastEventText}>This event has ended</Text>
            </View>
          )}
        </View>

        {/* Suggested Events */}
        {club?.clubEvents?.filter(e => e.id !== eventId).length > 0 && (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>You Might Also Like</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.suggestedEventsScroll}>
              {club?.clubEvents?.filter(e => e.id !== eventId).slice(0, 3).map(suggestedEvent => (
                <TouchableOpacity 
                  key={suggestedEvent.id}
                  style={styles.suggestedEvent}
                  onPress={() => router.push(`/event?clubId=${clubId}&eventId=${suggestedEvent.id}`)}
                >
                  <View style={styles.suggestedEventImage}>
                    <MaterialIcons name="event" size={40} color="#2563eb" />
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
    backgroundColor: '#f4f6f8',
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#64748b',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 18,
    color: '#ef4444',
    marginBottom: 20,
  },
  backButton: {
    backgroundColor: '#2563eb',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  backButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    marginBottom: 20,
  },
  clubName: {
    fontSize: 16,
    color: '#2563eb',
    fontWeight: '600',
    marginBottom: 4,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: '#1a1a2e',
    lineHeight: 38,
  },
  detailsCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  detailText: {
    fontSize: 16,
    color: '#4a4a4a',
    marginLeft: 16,
  },
  imagePlaceholder: {
    height: 200,
    backgroundColor: '#e0e7ff',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 12,
  },
  description: {
    fontSize: 16,
    color: '#4a4a4a',
    lineHeight: 24,
  },
  attendeesScrollView: {
    marginTop: 8,
  },
  attendeeBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e0e7ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  attendeeInitial: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#2563eb',
  },
  actionsContainer: {
    marginTop: 16,
    marginBottom: 24,
  },
  registerButton: {
    backgroundColor: '#2563eb',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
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
    backgroundColor: '#d1fae5',
    padding: 16,
    borderRadius: 12,
  },
  registeredText: {
    fontSize: 18,
    color: '#065f46',
    marginLeft: 12,
    fontWeight: '700',
  },
  pastEventBadge: {
    backgroundColor: '#fee2e2',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  pastEventText: {
    fontSize: 18,
    color: '#b91c1c',
    fontWeight: '700',
  },
  suggestedEventsScroll: {
    paddingVertical: 8,
  },
  suggestedEvent: {
    width: 180,
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 12,
    marginRight: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  suggestedEventImage: {
    height: 100,
    backgroundColor: '#eef2ff',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  suggestedEventTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a2e',
    marginBottom: 4,
  },
  suggestedEventDate: {
    fontSize: 14,
    color: '#64748b',
  },
  reminderSection: {
    marginTop: 16,
    alignItems: 'center',
  },
  reminderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e0e7ff',
    padding: 16,
    borderRadius: 12,
    width: '100%',
    justifyContent: 'center',
  },
  reminderButtonText: {
    fontSize: 16,
    color: '#2563eb',
    marginLeft: 12,
    fontWeight: '600',
  },
});