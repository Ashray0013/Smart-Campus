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
    const [myClubs, setMyClubs] = useState([]);
    const [coordinatorClubs, setCoordinatorClubs] = useState([]);
    const [allEvents, setAllEvents] = useState([]);
    const [filteredEvents, setFilteredEvents] = useState([]);
    const [todaysEvents, setTodaysEvents] = useState([]);
    const [upcomingEvents, setUpcomingEvents] = useState([]);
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

    const categorizeEvents = (events) => {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const todays = [];
        const upcoming = [];
        const past = [];

        events.forEach(event => {
            const eventDate = new Date(event.date);
            const eventTime = event.time;

            const timeParts = eventTime?.match(/(\d+):(\d+)\s(AM|PM)/);
            if (!timeParts) return;

            let hours = parseInt(timeParts[1], 10);
            const minutes = parseInt(timeParts[2], 10);
            const ampm = timeParts[3];

            if (ampm === 'PM' && hours < 12) hours += 12;
            if (ampm === 'AM' && hours === 12) hours = 0;

            const eventDateTime = new Date(
                eventDate.getFullYear(),
                eventDate.getMonth(),
                eventDate.getDate(),
                hours,
                minutes
            );
            
            if (eventDateTime >= now) {
                if (eventDate.toDateString() === today.toDateString()) {
                    todays.push(event);
                } else {
                    upcoming.push(event);
                }
            } else {
                past.push(event);
            }
        });
        
        setTodaysEvents(todays);
        setUpcomingEvents(upcoming);
    };

    const checkUserRoleAndSortClubs = (clubs) => {
        const coordinatorClubs = [];
        const myClubs = [];
        const userId = auth.currentUser?.uid;

        clubs.forEach(club => {
            const isCoordinator = club.membershipInfo?.designation === 'Coordinator';
            if (isCoordinator) {
                coordinatorClubs.push(club);
            } else {
                myClubs.push(club);
            }
        });
        setCoordinatorClubs(coordinatorClubs);
        setMyClubs(myClubs);
    };

    const fetchUserClubsAndEvents = async (isRefresh = false) => {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else {
                setLoading(true);
            }

            const user = auth.currentUser;
            if (!user) {
                setMyClubs([]);
                setCoordinatorClubs([]);
                setAllEvents([]);
                setFilteredEvents([]);
                setTodaysEvents([]);
                setUpcomingEvents([]);
                return;
            }

            const userDoc = await getDoc(doc(db, "users", user.uid));
            if (!userDoc.exists()) {
                setMyClubs([]);
                setCoordinatorClubs([]);
                setAllEvents([]);
                setFilteredEvents([]);
                setTodaysEvents([]);
                setUpcomingEvents([]);
                return;
            }

            const userData = userDoc.data();
            const joinedClubsData = userData.joinedClubs || [];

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
            checkUserRoleAndSortClubs(validClubs);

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

            const sortedEvents = allEvents.sort((a, b) => {
                return sortOrder === 'latest' ?
                    b.dateObj - a.dateObj :
                    a.dateObj - b.dateObj;
            });

            setAllEvents(sortedEvents);
            categorizeEvents(sortedEvents);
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
        filterEvents(allEvents, searchQuery, eventLimit);
    }, [searchQuery, eventLimit, allEvents]);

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

    const renderClubItem = ({ item, isCoordinator }) => {
        const clubItemStyle = isCoordinator ? styles.coordinatorClubItem : styles.clubItem;
        const roleStyle = isCoordinator ? styles.coordinatorRole : styles.memberRole;
        const clubNameStyle = isCoordinator ? styles.coordinatorClubName : styles.clubName;

        return (
            <TouchableOpacity
                key={item.id}
                style={clubItemStyle}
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
                        <Text style={clubNameStyle} numberOfLines={1}>{item.clubName}</Text>
                        <Text style={roleStyle}>
                            {item.membershipInfo.designation || "Member"}
                        </Text>
                    </View>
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
            if (ms < 0) return "Past";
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
                key={item.id}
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

    const hasClubs = myClubs.length > 0 || coordinatorClubs.length > 0;
    const hasEvents = allEvents.length > 0;
    const hasTodaysEvents = todaysEvents.length > 0;
    const hasUpcomingEvents = upcomingEvents.length > 0;
    const hasFilteredEvents = filteredEvents.length > 0;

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
                    {/* Header with back button */}
                    <View style={styles.headerContainer}>
                        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                            <Ionicons name="arrow-back" size={24} color="#1e293b" />
                        </TouchableOpacity>
                        <View style={styles.headerTextContainer}>
                            <Text style={styles.title}>My Clubs</Text>
                            <Text style={styles.subtitle}>Your communities and upcoming events</Text>
                        </View>
                    </View>

                    {/* Coordinator Clubs Section */}
                    {coordinatorClubs.length > 0 && (
                        <>
                            <Text style={styles.sectionTitle}>Admin Clubs</Text>
                            <FlatList
                                data={coordinatorClubs}
                                renderItem={({ item }) => renderClubItem({ item, isCoordinator: true })}
                                keyExtractor={item => item.id}
                                numColumns={2}
                                scrollEnabled={false}
                                columnWrapperStyle={styles.clubGrid}
                                contentContainerStyle={styles.listContainer}
                            />
                        </>
                    )}

                    {/* Joined Clubs Section */}
                    {myClubs.length > 0 && (
                        <>
                            <Text style={styles.sectionTitle}>Joined Clubs</Text>
                            <FlatList
                                data={myClubs}
                                renderItem={({ item }) => renderClubItem({ item, isCoordinator: false })}
                                keyExtractor={item => item.id}
                                numColumns={2}
                                scrollEnabled={false}
                                columnWrapperStyle={styles.clubGrid}
                                contentContainerStyle={styles.listContainer}
                            />
                        </>
                    )}

                    {!hasClubs && (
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

                    {/* Events Section */}
                    {hasEvents && (
                        <>
                            <View style={styles.eventsHeader}>
                                <Text style={styles.sectionTitle}>Club Events</Text>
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

                            {hasFilteredEvents ? (
                                <>
                                    {todaysEvents.length > 0 ? (
                                        <>
                                            <Text style={styles.subSectionTitle}>Today's Events</Text>
                                            <FlatList
                                                data={todaysEvents}
                                                renderItem={renderEventItem}
                                                keyExtractor={item => item.id}
                                                scrollEnabled={false}
                                                contentContainerStyle={styles.listContainer}
                                            />
                                        </>
                                    ) : (
                                        <Text style={styles.noEventsTodayText}>No events today.</Text>
                                    )}

                                    {upcomingEvents.length > 0 && (
                                        <>
                                            <Text style={styles.subSectionTitle}>Upcoming Events</Text>
                                            <FlatList
                                                data={upcomingEvents}
                                                renderItem={renderEventItem}
                                                keyExtractor={item => item.id}
                                                scrollEnabled={false}
                                                contentContainerStyle={styles.listContainer}
                                            />
                                        </>
                                    )}
                                </>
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

                    {!hasEvents && hasClubs && (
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
        backgroundColor: "#0a0a0a", // Deeper, more saturated black for contrast
    },
    scrollContainer: {
        padding: 20, // Slightly more padding
        paddingBottom: 30, // More padding at the bottom for content
    },
    centered: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    loadingText: {
        marginTop: 16,
        fontSize: 16,
        color: "#999",
    },
    headerContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 28, // Increased margin for more breathing room
    },
    backButton: {
        marginRight: 20,
        padding: 10,
    },
    headerTextContainer: {
        flex: 1,
    },
    title: {
        fontSize: 32, // Larger, more impactful title
        fontWeight: "700",
        color: "#f5f5f5", // Brighter white for primary text
    },
    subtitle: {
        fontSize: 16,
        color: "#bbb", // Subtle gray for secondary text
        marginTop: 4,
    },
    sectionTitle: {
        fontSize: 20, // Slightly larger
        fontWeight: "600",
        color: "#f5f5f5",
        marginBottom: 16,
        marginTop: 12,
    },
    subSectionTitle: {
        fontSize: 18,
        fontWeight: "600",
        color: "#ddd",
        marginBottom: 10,
    },
    noEventsTodayText: {
        fontSize: 14,
        color: '#888',
        textAlign: 'center',
        paddingVertical: 12,
    },
    eventsHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    eventControls: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    sortButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#1f2937', // A muted, professional blue-gray
        paddingHorizontal: 14, // Increased padding
        paddingVertical: 8,
        borderRadius: 10,
        marginRight: 10,
    },
    sortButtonText: {
        color: '#60a5fa', // A clear, bright blue accent color
        fontSize: 14,
        marginRight: 6,
        fontWeight: '500',
    },
    filterButton: {
        backgroundColor: '#1f2937',
        padding: 8,
        borderRadius: 10,
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#1c1c1c', // Slightly lighter than the background
        borderRadius: 10,
        paddingHorizontal: 16,
        paddingVertical: 10,
        marginBottom: 20,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.5,
        shadowRadius: 5,
        elevation: 5,
    },
    searchIcon: {
        marginRight: 12,
        color: '#888',
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        color: '#eee',
    },
    listContainer: {
        paddingBottom: 24,
    },
    clubGrid: {
        justifyContent: 'space-between',
        marginBottom: 12,
    },
    clubItem: {
        backgroundColor: "#1c1c1c",
        borderRadius: 16, // Softer, more modern corners
        padding: 20, // Increased padding for a spacious feel
        flex: 1,
        margin: 6, // Slightly more margin
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.5,
        shadowRadius: 5,
        elevation: 5,
    },
    coordinatorClubItem: {
        backgroundColor: "#4f46e5", // Brighter, more saturated purple
        borderRadius: 16,
        padding: 20,
        flex: 1,
        margin: 6,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.5,
        shadowRadius: 5,
        elevation: 5,
    },
    clubAvatar: {
        width: 50,
        height: 50,
        borderRadius: 25,
        backgroundColor: "#333",
        alignItems: "center",
        justifyContent: "center",
        marginRight: 18,
    },
    upcomingEventItem: {
        borderColor: "#4f46e5",
        borderWidth: 2, // Thicker border for more emphasis
    },
    countdownText: {
        marginTop: 6,
        fontSize: 14,
        color: "#22c55e", // A vibrant green accent
        fontWeight: "600",
    },
    clubAvatarText: {
        color: "#d1d5db",
        fontSize: 22,
        fontWeight: "bold",
    },
    clubContent: {
        flex: 1,
    },
    clubHeader: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 10,
    },
    clubName: {
        fontSize: 18,
        fontWeight: "600",
        color: "#f5f5f5",
        flex: 1,
    },
    coordinatorClubName: {
        fontSize: 18,
        fontWeight: "600",
        color: "#fff",
        flex: 1,
    },
    memberRole: {
        fontSize: 12,
        color: "#ccc",
        marginLeft: 8,
        backgroundColor: "#222",
        borderRadius: 14,
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    coordinatorRole: {
        fontSize: 12,
        color: "#fff",
        marginLeft: 8,
        backgroundColor: "#8b5cf6",
        borderRadius: 14,
        paddingHorizontal: 10,
        paddingVertical: 4,
    },
    clubDescription: {
        fontSize: 14,
        color: "#aaa",
        lineHeight: 22, // Better line height for readability
        marginBottom: 16,
    },
    clubStats: {
        flexDirection: "row",
        alignItems: "center",
    },
    statItem: {
        flexDirection: "row",
        alignItems: "center",
        marginRight: 20, // Increased spacing between stats
    },
    statText: {
        fontSize: 12,
        color: "#ccc",
        marginLeft: 6,
    },
    eventItem: {
        backgroundColor: "#1c1c1c",
        borderRadius: 16,
        padding: 20,
        marginBottom: 16,
        flexDirection: "row",
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.5,
        shadowRadius: 5,
        elevation: 5,
    },
    pastEventItem: {
        opacity: 0.6, // Slightly more faded
    },
    eventDateContainer: {
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#333",
        borderRadius: 12,
        padding: 14,
        width: 65,
        marginRight: 20,
    },
    eventDay: {
        fontSize: 24, // Larger
        fontWeight: "bold",
        color: "#f5f5f5",
    },
    eventMonth: {
        fontSize: 13,
        color: "#d1d5db",
        textTransform: "uppercase",
    },
    eventTodayBadge: {
        fontSize: 11,
        color: "white",
        backgroundColor: "#22c55e",
        borderRadius: 6,
        paddingHorizontal: 6,
        paddingVertical: 3,
        marginTop: 6,
    },
    eventDetails: {
        flex: 1,
    },
    eventTitle: {
        fontSize: 18,
        fontWeight: "600",
        color: "#f5f5f5",
        marginBottom: 6,
    },
    eventClub: {
        fontSize: 15,
        color: "#60a5fa",
        marginBottom: 10,
        fontWeight: "500",
    },
    eventMeta: {
        flexDirection: "row",
        marginBottom: 6,
    },
    eventMetaItem: {
        flexDirection: "row",
        alignItems: "center",
        marginRight: 20,
    },
    eventMetaText: {
        fontSize: 14,
        color: "#ccc",
        marginLeft: 6,
    },
    emptyState: {
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 60,
    },
    emptyEventsState: {
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 40,
    },
    emptyStateTitle: {
        fontSize: 20,
        fontWeight: "600",
        color: "#f5f5f5",
        marginTop: 20,
    },
    emptyStateText: {
        fontSize: 15,
        color: "#aaa",
        marginTop: 6,
        textAlign: "center",
        maxWidth: "85%",
    },
    exploreButton: {
        marginTop: 20,
        backgroundColor: "#4f46e5",
        borderRadius: 10,
        paddingVertical: 14,
        paddingHorizontal: 28,
    },
    exploreButtonText: {
        color: "white",
        fontWeight: "600",
        fontSize: 16,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.7)', // Slightly less opaque for better depth
        justifyContent: 'flex-end',
    },
    modalContainer: {
        backgroundColor: '#1c1c1c',
        borderTopLeftRadius: 20, // Softer corners
        borderTopRightRadius: 20,
        padding: 24,
        maxHeight: '60%', // Allows more content to be visible
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    modalTitle: {
        fontSize: 22,
        fontWeight: '600',
        color: '#f5f5f5',
    },
    modalSection: {
        marginBottom: 24,
    },
    filterLabel: {
        fontSize: 17,
        color: '#bbb',
        marginBottom: 14,
    },
    filterOptions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10, // Increased gap for better visual separation
    },
    filterOption: {
        backgroundColor: '#333',
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 22,
    },
    selectedFilterOption: {
        backgroundColor: '#4f46e5',
    },
    filterOptionText: {
        color: '#d1d5db',
    },
    selectedFilterOptionText: {
        color: 'white',
        fontWeight: '600',
    },
});