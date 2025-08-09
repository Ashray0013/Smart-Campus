import React, { useState, useEffect, useRef } from "react";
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
  Alert,
  Animated,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { auth, db } from ".././firebase";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { Ionicons, Feather } from "@expo/vector-icons";
import { KeyboardAvoidingView } from "react-native";

const { width } = Dimensions.get('window');

const EVENT_LIMIT_OPTIONS = [5, 10, 15, 20, 'All'];

export default function Explore() {
  const [joinedClubs, setJoinedClubs] = useState([]);
  const [featuredClubs, setFeaturedClubs] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [filteredEvents, setFilteredEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilterModal, setShowFilterModal] = useState(false);
  const [eventLimit, setEventLimit] = useState(10);
  const [sortOrder, setSortOrder] = useState('latest');
  
  const scrollY = useRef(new Animated.Value(0)).current;
  const headerHeight = scrollY.interpolate({
    inputRange: [0, 80],
    outputRange: [120, 60],
    extrapolate: 'clamp',
  });
  const headerTitleOpacity = scrollY.interpolate({
    inputRange: [0, 40],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });
  const smallHeaderTitleOpacity = scrollY.interpolate({
    inputRange: [40, 80],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(interval);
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
        setFeaturedClubs([]);
        return;
      }

      const userDoc = await getDoc(doc(db, "users", user.uid));
      if (!userDoc.exists()) {
        setJoinedClubs([]);
        setUpcomingEvents([]);
        setFilteredEvents([]);
        setFeaturedClubs([]);
        return;
      }

      const userData = userDoc.data();
      const joinedClubIds = (userData.joinedClubs || []).map(c => c.clubId);

      const allClubsQuery = query(collection(db, "clubs"));
      const allClubsSnapshot = await getDocs(allClubsQuery);
      const allClubs = allClubsSnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

      const joinedClubsData = allClubs
        .filter(club => joinedClubIds.includes(club.id))
        .map(club => {
          const membershipInfo = userData.joinedClubs.find(c => c.clubId === club.id);
          return { ...club, membershipInfo };
        });
      setJoinedClubs(joinedClubsData);
      setFeaturedClubs(allClubs.filter(club => !joinedClubIds.includes(club.id)));

      const allEvents = [];
      for (const club of joinedClubsData) {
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

      const sortedEvents = allEvents.sort((a, b) => {
        return sortOrder === 'latest' ? 
          b.dateObj - a.dateObj :
          a.dateObj - b.dateObj;
      });
      
      setUpcomingEvents(sortedEvents);
      filterEvents(sortedEvents, searchQuery, eventLimit);

    } catch (error) {
      console.error("Error fetching clubs and events:", error);
      Alert.alert("Error", "Failed to load content");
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
    
    if (query) {
      filtered = filtered.filter(event => 
        event.name.toLowerCase().includes(query.toLowerCase()) ||
        event.clubName.toLowerCase().includes(query.toLowerCase()) ||
        event.venue.toLowerCase().includes(query.toLowerCase())
      );
    }
    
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

  const renderFeaturedClubItem = ({ item }) => {
    return (
      <TouchableOpacity
        style={styles.featuredClubCard}
        onPress={() => router.push(`/viewClub?clubId=${item.id}`)}
        activeOpacity={0.8}
      >
        <View style={styles.featuredClubHeader}>
          <View style={styles.featuredClubAvatar}>
            <Text style={styles.featuredClubAvatarText}>
              {item.clubName.charAt(0).toUpperCase()}
            </Text>
          </View>
          <Text style={styles.featuredClubName} numberOfLines={1}>{item.clubName}</Text>
        </View>
        <Text style={styles.featuredClubDescription} numberOfLines={2}>
          {item.clubDescription || "No description available"}
        </Text>
        <View style={styles.featuredClubFooter}>
          <View style={styles.statItem}>
            <Ionicons name="people-outline" size={14} color="#64748b" />
            <Text style={styles.statText}>{item.totalMembers || 0} members</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderEventItem = ({ item }) => {
    const eventDate = item.dateObj || new Date(item.date);
    const now = currentTime;
    const isPast = eventDate < now;
    const isFuture = eventDate > now;
    const timeDiff = isFuture ? eventDate - now : 0;

    const formatCountdown = (ms) => {
      const totalSeconds = Math.floor(ms / 1000);
      const days = Math.floor(totalSeconds / (3600 * 24));
      const hours = Math.floor((totalSeconds % (3600 * 24)) / 3600);
      const minutes = Math.floor((totalSeconds % 3600) / 60);

      if (days > 0) return `${days}d ${hours}h ${minutes}m`;
      if (hours > 0) return `${hours}h ${minutes}m`;
      return `${minutes}m`;
    };

    return (
      <TouchableOpacity
        style={[
          styles.eventItem,
          isPast && styles.pastEventItem,
        ]}
        onPress={() => router.push(`/event?clubId=${item.clubId}&eventId=${item.id}`)}
        activeOpacity={0.8}
      >
        <View style={styles.eventDetails}>
          <View style={styles.eventHeader}>
            <View style={styles.eventClubAvatar}>
              <Text style={styles.eventClubAvatarText}>
                {item.clubName.charAt(0).toUpperCase()}
              </Text>
            </View>
            <View>
              <Text style={styles.eventClub} numberOfLines={1}>{item.clubName}</Text>
              <Text style={styles.eventTime}>{eventDate.toLocaleDateString()} at {item.time}</Text>
            </View>
          </View>
          
          <Text style={styles.eventTitle}>{item.name}</Text>

          <View style={styles.eventMeta}>
            <View style={styles.eventMetaItem}>
              <Ionicons name="location-outline" size={14} color="#64748b" />
              <Text style={styles.eventMetaText}>{item.venue}</Text>
            </View>
            {isFuture && (
              <View style={styles.eventMetaItem}>
                <Ionicons name="time-outline" size={14} color="#10b981" />
                <Text style={styles.countdownText}>
                  Starts in {formatCountdown(timeDiff)}
                </Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#6366f1" />
          <Text style={styles.loadingText}>Loading content...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 100 : 0}
      >
        {/* Dynamic Header */}
        <Animated.View style={[styles.header, { height: headerHeight }]}>
          <Animated.View style={[styles.largeHeader, { opacity: headerTitleOpacity }]}>
            <Text style={styles.title}>Explore</Text>
            <Text style={styles.subtitle}>Discover new communities and events</Text>
          </Animated.View>
          <Animated.View style={[styles.smallHeader, { opacity: smallHeaderTitleOpacity }]}>
            <Text style={styles.smallTitle}>Explore</Text>
          </Animated.View>
        </Animated.View>

        <ScrollView
          style={{ flex: 1 }}
          scrollEventThrottle={16}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
            useNativeDriver: false,
          })}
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
          <View style={styles.scrollContentContainer}>
            {/* Search Bar */}
            <View style={styles.searchContainer}>
              <Feather name="search" size={20} color="#94a3b8" style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Search events, clubs, or venues..."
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

            {/* Featured Clubs Section */}
            {featuredClubs.length > 0 && (
              <View style={styles.sectionContainer}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>Featured Clubs</Text>
                  <TouchableOpacity onPress={() => router.push("/clubs")}>
                    <Text style={styles.linkText}>See All</Text>
                  </TouchableOpacity>
                </View>
                <FlatList
                  data={featuredClubs}
                  renderItem={renderFeaturedClubItem}
                  keyExtractor={item => item.id}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.featuredListContainer}
                />
              </View>
            )}
            
            {/* Main Feed: Combined Events & Joined Clubs */}
            <View style={styles.sectionContainer}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Upcoming Events</Text>
                <View style={styles.feedControls}>
                  <TouchableOpacity
                    style={styles.sortButton}
                    onPress={toggleSortOrder}
                  >
                    <Text style={styles.sortButtonText}>
                      {sortOrder === 'latest' ? 'Latest' : 'Oldest'}
                    </Text>
                    <Ionicons
                      name={sortOrder === 'latest' ? 'arrow-down-outline' : 'arrow-up-outline'}
                      size={16}
                      color="#6366f1"
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.filterButton}
                    onPress={() => setShowFilterModal(true)}
                  >
                    <Ionicons name="filter-outline" size={18} color="#6366f1" />
                  </TouchableOpacity>
                </View>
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
                  <Ionicons name="calendar-outline" size={48} color="#cbd5e1" />
                  <Text style={styles.emptyStateTitle}>No upcoming events</Text>
                  <Text style={styles.emptyStateText}>
                    Events from your clubs will appear here. Join a club to get started!
                  </Text>
                </View>
              )}
            </View>
          </View>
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
    backgroundColor: "#f0f2f5",
  },
  scrollContentContainer: {
    padding: 16,
    paddingBottom: 24,
    paddingTop: 0,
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
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 3,
  },
  largeHeader: {
    paddingBottom: 16,
  },
  smallHeader: {
    position: 'absolute',
    bottom: 16,
    left: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1e293b",
  },
  smallTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#1e293b",
  },
  subtitle: {
    fontSize: 16,
    color: "#64748b",
    marginTop: 4,
  },
  sectionContainer: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#1e293b",
  },
  linkText: {
    color: '#6366f1',
    fontWeight: '600',
  },
  featuredListContainer: {
    paddingHorizontal: 0,
    paddingBottom: 12,
  },
  featuredClubCard: {
    backgroundColor: 'white',
    width: width * 0.7,
    marginRight: 16,
    borderRadius: 12,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
    borderLeftWidth: 4,
    borderLeftColor: '#6366f1',
  },
  featuredClubHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  featuredClubAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#eef2ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  featuredClubAvatarText: {
    color: '#6366f1',
    fontSize: 18,
    fontWeight: 'bold',
  },
  featuredClubName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1e293b',
    flex: 1,
  },
  featuredClubDescription: {
    fontSize: 13,
    color: '#64748b',
    lineHeight: 18,
    marginBottom: 12,
  },
  featuredClubFooter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  feedControls: {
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
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 24,
    marginTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#1e293b',
  },
  listContainer: {
    paddingBottom: 16,
  },
  eventItem: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  pastEventItem: {
    opacity: 0.7,
  },
  eventHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  eventClubAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#eef2ff',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  eventClubAvatarText: {
    color: '#6366f1',
    fontSize: 14,
    fontWeight: 'bold',
  },
  eventClub: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
  },
  eventTime: {
    fontSize: 12,
    color: '#64748b',
  },
  eventTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 12,
  },
  eventMeta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 12,
    gap: 16,
  },
  eventMetaItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  eventMetaText: {
    fontSize: 14,
    color: "#64748b",
    marginLeft: 4,
  },
  countdownText: {
    fontSize: 14,
    color: "#10b981",
    fontWeight: "500",
    marginLeft: 4,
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