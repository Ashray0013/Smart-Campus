import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Dimensions,
  TextInput,
  Modal,
  Alert
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { auth, db } from "./firebase";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { Ionicons, MaterialIcons, Feather } from "@expo/vector-icons";
import DateTimePicker from '@react-native-community/datetimepicker';
import { KeyboardAvoidingView } from "react-native";
import { Platform } from "react-native";

const { width } = Dimensions.get('window');

const EVENT_LIMIT_OPTIONS = [5, 10, 15, 20, 'All'];

export default function JoinedClubs() {
  const [joinedClubs, setJoinedClubs] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [filteredEvents, setFilteredEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [eventLimit, setEventLimit] = useState(10);
  const [sortOrder, setSortOrder] = useState('latest'); // 'latest' or 'oldest'

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000); // Update every second
    return () => clearInterval(interval); // Cleanup
  }, []);

  const fetchUserClubsAndEvents = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const user = auth.currentUser;
      if (!user) {
        setJoinedClubs([]);
        setUpcomingEvents([]);
        setFilteredEvents([]);
        return;
      }

      // Get user's joined clubs
      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (!userDoc.exists()) {
        setJoinedClubs([]);
        setUpcomingEvents([]);
        setFilteredEvents([]);
        return;
      }

      const userData = userDoc.data();
      const joinedClubsData = userData.joinedClubs || [];
      
      // Get full club details for joined clubs
      const clubsPromises = joinedClubsData.map(async (membership) => {
        const clubDoc = await getDoc(doc(db, "clubs", membership.clubId));
        if (clubDoc.exists()) {
          return {
            ...clubDoc.data(),
            id: clubDoc.id,
            membershipInfo: membership
          };
        }
        return null;
      });

      const clubsResults = await Promise.all(clubsPromises);
      const validClubs = clubsResults.filter(club => club !== null);
      setJoinedClubs(validClubs);

      // Collect all events from joined clubs
      const allEvents = [];
      for (const club of validClubs) {
        if (club.clubEvents && club.clubEvents.length > 0) {
          club.clubEvents.forEach(event => {
            allEvents.push({
              ...event,
              clubId: club.id,
              clubName: club.clubName,
              dateObj: new Date(event.date)
            });
          });
        }
      }

      // Sort events by date based on current sort order
      const sortedEvents = allEvents.sort((a, b) => {
        return sortOrder === 'latest' ? 
          b.dateObj - a.dateObj : // Latest first
          a.dateObj - b.dateObj;   // Oldest first
      });
      
      setUpcomingEvents(sortedEvents);
      filterEvents(sortedEvents, searchQuery, eventLimit);

    } catch (error) {
      console.error("Error fetching joined clubs:", error);
      Alert.alert("Error", "Failed to load your clubs");
    } finally {
      if (isRefresh) {
        setRefreshing(false);
      } else {
        setLoading(false);
      }
    }
  };

  const filterEvents = (events, query, limit) => {
    let filtered = [...events];
    
    // Apply search filter
    if (query) {
      filtered = filtered.filter(event => 
        event.name.toLowerCase().includes(query.toLowerCase()) ||
        event.clubName.toLowerCase().includes(query.toLowerCase()) ||
        event.venue.toLowerCase().includes(query.toLowerCase())
      );
    }
    
    // Apply limit
    if (limit !== 'All') {
      filtered = filtered.slice(0, limit);
    }
    
    setFilteredEvents(filtered);
  };

  useEffect(() => {
    filterEvents(upcomingEvents, searchQuery, eventLimit);
  }, [searchQuery, eventLimit, upcomingEvents]);

  useEffect(() => {
    fetchUserClubsAndEvents();
  }, [sortOrder]);

  useFocusEffect(
    React.useCallback(() => {
      fetchUserClubsAndEvents();
    }, [])
  );

  const onRefresh = React.useCallback(() => {
    fetchUserClubsAndEvents(true);
  }, []);

  const toggleSortOrder = () => {
    setSortOrder(prev => prev === 'latest' ? 'oldest' : 'latest');
  };

  const renderClubItem = ({ item }) => {
    return (
      <TouchableOpacity
        style={styles.clubItem}
        onPress={() => router.push(`/viewClub?clubId=${item.id}`)}
        activeOpacity={0.8}
      >
        <View style={styles.clubAvatar}>
          <Text style={styles.clubAvatarText}>
            {item.clubName.charAt(0).toUpperCase()}
          </Text>
        </View>
        
        <View style={styles.clubContent}>
          <View style={styles.clubHeader}>
            <Text style={styles.clubName} numberOfLines={1}>{item.clubName}</Text>
            <Text style={styles.memberRole}>
              {item.membershipInfo.designation || "Member"}
            </Text>
          </View>
          
          <Text style={styles.clubDescription} numberOfLines={2}>
            {item.clubDescription || "No description available"}
          </Text>
          
          <View style={styles.clubStats}>
            <View style={styles.statItem}>
              <Ionicons name="people" size={14} color="#64748b" />
              <Text style={styles.statText}>{item.totalMembers || 0}</Text>
            </View>
            <View style={styles.statItem}>
              <Ionicons name="calendar" size={14} color="#64748b" />
              <Text style={styles.statText}>{item.clubEvents?.length || 0}</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderEventItem = ({ item }) => {
    const eventDate = item.dateObj || new Date(item.date);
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
      <TouchableOpacity
        style={[
          styles.eventItem,
          isPast && styles.pastEventItem,
          isFuture && styles.upcomingEventItem,
        ]}
        onPress={() => router.push(`/event?clubId=${item.clubId}&eventId=${item.id}`)}
        activeOpacity={0.8}
      >
        <View style={styles.eventDateContainer}>
          <Text style={styles.eventDay}>{eventDate.getDate()}</Text>
          <Text style={styles.eventMonth}>
            {eventDate.toLocaleString("default", { month: "short" })}
          </Text>
          {isToday && <Text style={styles.eventTodayBadge}>Today</Text>}
        </View>

        <View style={styles.eventDetails}>
          <Text style={styles.eventTitle}>{item.name}</Text>
          <Text style={styles.eventClub}>{item.clubName}</Text>

          <View style={styles.eventMeta}>
            <View style={styles.eventMetaItem}>
              <Ionicons name="time-outline" size={14} color="#64748b" />
              <Text style={styles.eventMetaText}>{item.time}</Text>
            </View>
            <View style={styles.eventMetaItem}>
              <Ionicons name="location-outline" size={14} color="#64748b" />
              <Text style={styles.eventMetaText}>{item.venue}</Text>
            </View>
          </View>

          {isFuture && (
            <Text style={styles.countdownText}>
              Starts in: {formatCountdown(timeDiff)}
            </Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#6366f1" />
          <Text style={styles.loadingText}>Loading your clubs...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
       style={{ flex: 1 }}
       behavior={Platform.OS === "ios" ? "padding" : "height"} 
       keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 0}>
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={["#6366f1"]}
            tintColor="#6366f1"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>My Clubs</Text>
          <Text style={styles.subtitle}>Your communities and upcoming events</Text>
        </View>

        {/* Joined Clubs Section */}
        {joinedClubs.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>Your Clubs</Text>
            <FlatList
              data={joinedClubs}
              renderItem={renderClubItem}
              keyExtractor={item => item.id}
              scrollEnabled={false}
              contentContainerStyle={styles.listContainer}
            />
          </>
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="people-outline" size={48} color="#cbd5e1" />
            <Text style={styles.emptyStateTitle}>No joined clubs</Text>
            <Text style={styles.emptyStateText}>
              Join clubs to see them here and get event updates
            </Text>
            <TouchableOpacity
              style={styles.exploreButton}
              onPress={() => router.push("/clubs")}
            >
              <Text style={styles.exploreButtonText}>Explore Clubs</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Upcoming Events Section */}
        {upcomingEvents.length > 0 && (
          <>
            <View style={styles.eventsHeader}>
              <Text style={styles.sectionTitle}>Upcoming Events</Text>
              
              <View style={styles.eventControls}>
                <TouchableOpacity 
                  style={styles.sortButton}
                  onPress={toggleSortOrder}
                >
                  <Text style={styles.sortButtonText}>
                    {sortOrder === 'latest' ? 'Latest First' : 'Oldest First'}
                  </Text>
                  <Ionicons 
                    name={sortOrder === 'latest' ? 'arrow-down' : 'arrow-up'} 
                    size={16} 
                    color="#6366f1" 
                  />
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={styles.filterButton}
                  onPress={() => setShowFilterModal(true)}
                >
                  <Ionicons name="filter" size={18} color="#6366f1" />
                </TouchableOpacity>
              </View>
            </View>
            
            {/* Search Bar */}
            <View style={styles.searchContainer}>
              <Feather name="search" size={20} color="#94a3b8" style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search events..."
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholderTextColor="#94a3b8"
              />
              {searchQuery ? (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={20} color="#94a3b8" />
                </TouchableOpacity>
              ) : null}
            </View>
            
            {filteredEvents.length > 0 ? (
              <FlatList
                data={filteredEvents}
                renderItem={renderEventItem}
                keyExtractor={(item, index) => `${item.id}_${index}`}
                scrollEnabled={false}
                contentContainerStyle={styles.listContainer}
              />
            ) : (
              <View style={styles.emptyEventsState}>
                <Ionicons name="search-outline" size={48} color="#cbd5e1" />
                <Text style={styles.emptyStateTitle}>No events found</Text>
                <Text style={styles.emptyStateText}>
                  Try adjusting your search or filters
                </Text>
              </View>
            )}
          </>
        )}

        {joinedClubs.length > 0 && upcomingEvents.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={48} color="#cbd5e1" />
            <Text style={styles.emptyStateTitle}>No upcoming events</Text>
            <Text style={styles.emptyStateText}>
              Events from your clubs will appear here
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Filter Modal */}
      <Modal
        visible={showFilterModal}
        transparent={true}
        animationType="slide"
        onRequestClose={() => setShowFilterModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filter Events</Text>
              <TouchableOpacity onPress={() => setShowFilterModal(false)}>
                <Ionicons name="close" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.modalSection}>
              <Text style={styles.filterLabel}>Number of Events to Show</Text>
              <View style={styles.filterOptions}>
                {EVENT_LIMIT_OPTIONS.map(option => (
                  <TouchableOpacity
                    key={option}
                    style={[
                      styles.filterOption,
                      eventLimit === option && styles.selectedFilterOption
                    ]}
                    onPress={() => {
                      setEventLimit(option);
                      setShowFilterModal(false);
                    }}
                  >
                    <Text style={[
                      styles.filterOptionText,
                      eventLimit === option && styles.selectedFilterOptionText
                    ]}>
                      {option === 'All' ? 'Show All' : option}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        </View>
      </Modal>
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
    padding: 16,
    paddingBottom: 24,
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
  header: {
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1e293b",
  },
  subtitle: {
    fontSize: 16,
    color: "#64748b",
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 12,
    marginTop: 8,
  },
  eventsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eventControls: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sortButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eef2ff',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginRight: 8,
  },
  sortButtonText: {
    color: '#6366f1',
    fontSize: 14,
    marginRight: 4,
  },
  filterButton: {
    backgroundColor: '#eef2ff',
    padding: 6,
    borderRadius: 8,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'white',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#1e293b',
  },
  listContainer: {
    paddingBottom: 16,
  },
  clubItem: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: "row",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  clubAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#6366f1",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  upcomingEventItem: {
    borderColor: "#6366f1",
    borderWidth: 1,
  },
  countdownText: {
    marginTop: 4,
    fontSize: 13,
    color: "#10b981",
    fontWeight: "500",
  },
  clubAvatarText: {
    color: "white",
    fontSize: 20,
    fontWeight: "bold",
  },
  clubContent: {
    flex: 1,
  },
  clubHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  clubName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
    flex: 1,
  },
  memberRole: {
    fontSize: 12,
    color: "#64748b",
    marginLeft: 8,
    backgroundColor: "#e2e8f0",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  clubDescription: {
    fontSize: 14,
    color: "#64748b",
    lineHeight: 20,
    marginBottom: 12,
  },
  clubStats: {
    flexDirection: "row",
  },
  statItem: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 16,
  },
  statText: {
    fontSize: 12,
    color: "#64748b",
    marginLeft: 4,
  },
  eventItem: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: "row",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  pastEventItem: {
    opacity: 0.7,
  },
  eventDateContainer: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#eef2ff",
    borderRadius: 8,
    padding: 12,
    width: 60,
    marginRight: 16,
  },
  eventDay: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#6366f1",
  },
  eventMonth: {
    fontSize: 12,
    color: "#6366f1",
    textTransform: "uppercase",
  },
  eventTodayBadge: {
    fontSize: 10,
    color: "white",
    backgroundColor: "#10b981",
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 2,
    marginTop: 4,
  },
  eventDetails: {
    flex: 1,
  },
  eventTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 4,
  },
  eventClub: {
    fontSize: 14,
    color: "#6366f1",
    marginBottom: 8,
    fontWeight: "500",
  },
  eventMeta: {
    flexDirection: "row",
    marginBottom: 4,
  },
  eventMetaItem: {
    flexDirection: "row",
    alignItems: "center",
    marginRight: 16,
  },
  eventMetaText: {
    fontSize: 14,
    color: "#64748b",
    marginLeft: 4,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
  },
  emptyEventsState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 32,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1e293b",
    marginTop: 16,
  },
  emptyStateText: {
    fontSize: 14,
    color: "#64748b",
    marginTop: 4,
    textAlign: "center",
    maxWidth: "80%",
  },
  exploreButton: {
    marginTop: 16,
    backgroundColor: "#6366f1",
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 24,
  },
  exploreButtonText: {
    color: "white",
    fontWeight: "600",
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: 'white',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
    maxHeight: '50%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1e293b',
  },
  modalSection: {
    marginBottom: 20,
  },
  filterLabel: {
    fontSize: 16,
    color: '#64748b',
    marginBottom: 12,
  },
  filterOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterOption: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  selectedFilterOption: {
    backgroundColor: '#6366f1',
  },
  filterOptionText: {
    color: '#334155',
  },
  selectedFilterOptionText: {
    color: 'white',
  },
});