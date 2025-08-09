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
  FlatList
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import DateTimePicker from '@react-native-community/datetimepicker';
import { doc, getDoc, updateDoc, arrayUnion, serverTimestamp } from "firebase/firestore";
import { db, auth } from "./firebase";
import { useLocalSearchParams, router } from "expo-router";
import { MaterialIcons, Feather } from "@expo/vector-icons";
import { RefreshControl } from "react-native";

export default function AddEvent() {
  const { clubId } = useLocalSearchParams();
  const [clubData, setClubData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // Event form state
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

  // Fetch club data
  const fetchClubData = async () => {
    try {
      setLoading(true);
      const clubRef = doc(db, "clubs", clubId);
      const clubDoc = await getDoc(clubRef);
      
      if (clubDoc.exists()) {
        const data = clubDoc.data();
        setClubData({
          ...data,
          // Ensure clubEvents exists and is an array
          clubEvents: data.clubEvents || []
        });
      } else {
        Alert.alert("Error", "Club not found");
        router.back();
      }
    } catch (error) {
      console.error("Error fetching club data:", error);
      Alert.alert("Error", "Failed to load club data");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (clubId) {
      fetchClubData();
    }
  }, [clubId]);

  // Update current time every second for countdowns
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleDateChange = (event, selectedDate) => {
    setEventForm({
      ...eventForm,
      showDatePicker: false,
      date: selectedDate || eventForm.date
    });
  };

  const handleTimeChange = (event, selectedTime) => {
    setEventForm({
      ...eventForm,
      showTimePicker: false,
      time: selectedTime || eventForm.time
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
        date: eventForm.date.toISOString().split('T')[0], // Format as YYYY-MM-DD
        time: eventForm.time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        venue: eventForm.venue.trim(),
        organizer: eventForm.organizer.trim(),
        aim: eventForm.aim.trim(),
        createdAt: new Date().toISOString()
      };

      // Update Firestore
      const clubRef = doc(db, "clubs", clubId);
      await updateDoc(clubRef, {
        clubEvents: arrayUnion(newEvent),
        updatedAt: serverTimestamp()
      });

      // Update local state
      setClubData(prev => ({
        ...prev,
        clubEvents: [...prev.clubEvents, newEvent]
      }));

      // Reset form
      setEventForm({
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

      Alert.alert("Success", "Event added successfully");
    } catch (error) {
      console.error("Error adding event:", error);
      Alert.alert("Error", "Failed to add event");
    } finally {
      setLoading(false);
    }
  };

  const removeEvent = async (eventId) => {
    try {
      setLoading(true);
      const clubRef = doc(db, "clubs", clubId);
      const updatedEvents = clubData.clubEvents.filter(event => event.id !== eventId);
      
      await updateDoc(clubRef, {
        clubEvents: updatedEvents,
        updatedAt: serverTimestamp()
      });

      setClubData(prev => ({
        ...prev,
        clubEvents: updatedEvents
      }));

      Alert.alert("Success", "Event removed successfully");
    } catch (error) {
      console.error("Error removing event:", error);
      Alert.alert("Error", "Failed to remove event");
    } finally {
      setLoading(false);
    }
  };

  const renderEventItem = ({ item }) => {
    const eventDate = new Date(item.date);
    const now = currentTime;
    const isToday = eventDate.toDateString() === now.toDateString();
    const isPast = eventDate < now && !isToday;
    const isFuture = eventDate > now;
    const timeDiff = eventDate - now;

    const formatCountdown = (ms) => {
      const totalSeconds = Math.floor(ms / 1000);
      const hours = Math.floor(totalSeconds / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);
      const seconds = totalSeconds % 60;
      return `${hours.toString().padStart(2, "0")}:${minutes
        .toString()
        .padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
    };

    return (
      <View style={[
        styles.eventCard,
        isPast && styles.pastEvent,
        isFuture && styles.futureEvent
      ]}>
        <View style={styles.eventHeader}>
          <Text style={styles.eventName}>{item.name}</Text>
          {auth.currentUser?.uid === clubData?.coordinator && (
            <TouchableOpacity onPress={() => removeEvent(item.id)}>
              <Feather name="x" size={16} color="#ef4444" />
            </TouchableOpacity>
          )}
        </View>
        
        {item.description && (
          <Text style={styles.eventDescription}>{item.description}</Text>
        )}
        
        <View style={styles.eventDetails}>
          <View style={styles.detailRow}>
            <MaterialIcons name="calendar-today" size={14} color="#64748b" />
            <Text style={styles.detailText}>{item.date}</Text>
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
        
        {isFuture && (
          <Text style={styles.countdown}>
            Starts in: {formatCountdown(timeDiff)}
          </Text>
        )}
        
        {isToday && (
          <Text style={styles.todayBadge}>Today</Text>
        )}
      </View>
    );
  };

  if (loading && !clubData) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366f1" />
          <Text style={styles.loadingText}>Loading club data...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={fetchClubData}
            colors={["#6366f1"]}
            tintColor="#6366f1"
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Feather name="arrow-left" size={24} color="#1e293b" />
          </TouchableOpacity>
          <Text style={styles.title}>Manage Events</Text>
          <Text style={styles.clubName}>{clubData?.clubName}</Text>
        </View>

        {/* Existing Events */}
        <Text style={styles.sectionTitle}>Club Events</Text>
        
        {clubData?.clubEvents?.length > 0 ? (
          <FlatList
            data={clubData.clubEvents}
            renderItem={renderEventItem}
            keyExtractor={item => item.id}
            scrollEnabled={false}
            contentContainerStyle={styles.eventsList}
          />
        ) : (
          <View style={styles.emptyState}>
            <MaterialIcons name="event" size={48} color="#cbd5e1" />
            <Text style={styles.emptyText}>No events yet</Text>
          </View>
        )}

        {/* Add Event Form - Only visible to coordinator */}
        {1 && (
          <>
            <Text style={styles.sectionTitle}>Add New Event</Text>
            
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
              
              <TouchableOpacity
                style={styles.addButton}
                onPress={addEvent}
                disabled={!eventForm.name || !eventForm.venue || loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.addButtonText}>Add Event</Text>
                )}
              </TouchableOpacity>
            </View>
          </>
        )}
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
    paddingBottom: 24,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#64748b",
  },
  header: {
    marginBottom: 24,
  },
  backButton: {
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1e293b",
  },
  clubName: {
    fontSize: 18,
    color: "#6366f1",
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 12,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    backgroundColor: "#fff",
    borderRadius: 12,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 16,
    color: "#64748b",
    marginTop: 8,
  },
  eventsList: {
    paddingBottom: 16,
  },
  eventCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  pastEvent: {
    opacity: 0.7,
  },
  futureEvent: {
    borderLeftWidth: 4,
    borderLeftColor: "#6366f1",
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
  eventDescription: {
    fontSize: 14,
    color: "#475569",
    marginBottom: 12,
  },
  eventDetails: {
    marginTop: 8,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  detailText: {
    fontSize: 14,
    color: "#475569",
    marginLeft: 8,
  },
  countdown: {
    marginTop: 8,
    fontSize: 13,
    color: "#10b981",
    fontWeight: "500",
  },
  todayBadge: {
    marginTop: 8,
    fontSize: 12,
    color: "white",
    backgroundColor: "#10b981",
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    alignSelf: "flex-start",
  },
  formCard: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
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
  },
  textArea: {
    height: 100,
    textAlignVertical: "top",
  },
  datetimeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  datetimeInput: {
    width: "48%",
    justifyContent: "center",
  },
  addButton: {
    backgroundColor: "#6366f1",
    borderRadius: 8,
    padding: 16,
    alignItems: "center",
    marginTop: 8,
  },
  addButtonText: {
    color: "white",
    fontWeight: "600",
    fontSize: 16,
  },
});