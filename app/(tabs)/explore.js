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
    Platform,
    StatusBar,
    Image
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect } from "expo-router";
import { auth, db } from ".././firebase";
import { doc, getDoc, collection, query, where, getDocs } from "firebase/firestore";
import { Ionicons, Feather, MaterialIcons } from "@expo/vector-icons";
import { KeyboardAvoidingView } from "react-native";
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { TouchableWithoutFeedback } from "react-native";
import { Tab } from 'expo-router/tabs';

const { width } = Dimensions.get('window');

const EVENT_LIMIT_OPTIONS = [5, 10, 15, 20, 'All'];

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
    
    // Refs for auto-scrolling FlatLists
    const eventsListRef = useRef(null);
    const clubsListRef = useRef(null);
    const [currentEventIndex, setCurrentEventIndex] = useState(0);
    const [currentClubIndex, setCurrentClubIndex] = useState(0);

    // Auto-scroll logic for Events
    useEffect(() => {
        if (upcomingEvents.length > 1) {
            const interval = setInterval(() => {
                setCurrentEventIndex(prevIndex => {
                    const nextIndex = (prevIndex + 1) % upcomingEvents.length;
                    eventsListRef.current?.scrollToIndex({ index: nextIndex, animated: true, viewPosition: 0.5 });
                    return nextIndex;
                });
            }, 3000); // Scroll every 3 seconds

            return () => clearInterval(interval);
        }
    }, [upcomingEvents]);

    // Auto-scroll logic for Featured Clubs
    useEffect(() => {
        if (featuredClubs.length > 1) {
            const interval = setInterval(() => {
                setCurrentClubIndex(prevIndex => {
                    const nextIndex = (prevIndex + 1) % featuredClubs.length;
                    clubsListRef.current?.scrollToIndex({ index: nextIndex, animated: true, viewPosition: 0.5 });
                    return nextIndex;
                });
            }, 4500); // Scroll every 4.5 seconds

            return () => clearInterval(interval);
        }
    }, [featuredClubs]);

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
                            clubImage: club.clubImage,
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
        Haptics.selectionAsync();
        setSortOrder(prev => prev === 'latest' ? 'oldest' : 'latest');
    };

    const renderFeaturedClubItem = ({ item }) => {
        return (
            <TouchableOpacity
                style={styles.featuredClubCard}
                onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    router.push(`/viewClub?clubId=${item.id}`);
                }}
                activeOpacity={0.8}
            >
                <View style={styles.featuredClubImageContainer}>
                    {item.clubImage ? (
                        <Image 
                            source={{ uri: item.clubImage }}
                            style={styles.featuredClubImage}
                            resizeMode="cover"
                        />
                    ) : (
                        <View style={styles.featuredClubAvatar}>
                            <Text style={styles.featuredClubAvatarText}>
                                {item.clubName.charAt(0).toUpperCase()}
                            </Text>
                        </View>
                    )}
                </View>
                <View style={styles.featuredClubInfo}>
                    <Text style={styles.featuredClubName} numberOfLines={1}>{item.clubName}</Text>
                    <Text style={styles.featuredClubDescription} numberOfLines={2}>
                        {item.clubDescription || "No description available"}
                    </Text>
                </View>
                <View style={styles.featuredClubFooter}>
                    <View style={styles.statItem}>
                        <Ionicons name="people-outline" size={14} color={colors.textSecondary} />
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
                onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    router.push(`/event?clubId=${item.clubId}&eventId=${item.id}`);
                }}
                activeOpacity={0.8}
            >
                <View style={styles.eventDetails}>
                    <Text style={styles.eventClub}>{item.clubName}</Text>
                    <Text style={styles.eventTitle} numberOfLines={2}>{item.name}</Text>
                    <Text style={styles.eventTime}>
                        <Ionicons name="time-outline" size={12} color={colors.textSecondary} />
                        {" "}{item.time} • {item.venue}
                    </Text>
                    
                    {isFuture && (
                        <View style={styles.countdownContainer}>
                            <MaterialIcons name="timer" size={16} color={colors.accentGreen} />
                            <Text style={styles.countdownText}>
                                Starts in {formatCountdown(timeDiff)}
                            </Text>
                        </View>
                    )}
                </View>
            </TouchableOpacity>
        );
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.loadingContainer}>
                <StatusBar barStyle="light-content" backgroundColor={colors.background} />
                <View style={styles.centered}>
                    <ActivityIndicator size="large" color={colors.primary} />
                    <Text style={styles.loadingText}>Loading content...</Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <KeyboardAvoidingView 
            style={styles.container} 
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <StatusBar barStyle="light-content" backgroundColor={colors.background} />
            
            {/* Header */}
            <LinearGradient
                colors={[colors.gradientStart, colors.gradientEnd]}
                style={styles.header}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
            >
                <SafeAreaView edges={['top']}>
                    <View style={styles.headerContent}>
                        <Text style={styles.title}>Explore</Text>
                        <Text style={styles.subtitle}>Discover new communities and events</Text>
                    </View>
                </SafeAreaView>
            </LinearGradient>
            
            {/* Search Bar */}
            <View style={styles.searchContainer}>
                <Feather name="search" size={20} color={colors.textSecondary} style={styles.searchIcon} />
                <TextInput
                    style={styles.searchInput}
                    placeholder="Search events, clubs, or venues..."
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholderTextColor={colors.textSecondary}
                />
                {searchQuery ? (
                    <TouchableOpacity 
                        onPress={() => setSearchQuery('')}
                        style={styles.clearSearchButton}
                    >
                        <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                ) : null}
            </View>

            <ScrollView
                style={styles.scrollView}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        colors={[colors.primary]}
                        tintColor={colors.primary}
                    />
                }
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContentContainer}
            >
                {/* Upcoming Events Section (Auto-scrolling) */}
                <View style={styles.sectionContainer}>
                    <View style={styles.sectionHeader}>
                        <Text style={styles.sectionTitle}>Upcoming Events</Text>
                        {/* Feed Controls */}
                        <View style={styles.feedControls}>
                            <TouchableOpacity
                                style={styles.sortButton}
                                onPress={toggleSortOrder}
                                activeOpacity={0.8}
                            >
                                <Text style={styles.sortButtonText}>
                                    {sortOrder === 'latest' ? 'Latest' : 'Oldest'}
                                </Text>
                                <Ionicons
                                    name={sortOrder === 'latest' ? 'arrow-down' : 'arrow-up'}
                                    size={16}
                                    color={colors.primary}
                                />
                            </TouchableOpacity>
                        </View>
                    </View>
                    
                    {upcomingEvents.length > 0 ? (
                        <FlatList
                            ref={eventsListRef}
                            data={upcomingEvents}
                            renderItem={renderEventItem}
                            keyExtractor={(item, index) => `${item.id}_${index}`}
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            snapToInterval={width * 0.75 + 16}
                            decelerationRate="fast"
                            contentContainerStyle={styles.eventsHorizontalList}
                        />
                    ) : (
                        <View style={styles.emptyEventsState}>
                            <Ionicons name="calendar-outline" size={48} color={colors.divider} />
                            <Text style={styles.emptyStateTitle}>No upcoming events</Text>
                            <Text style={styles.emptyStateText}>
                                Events from your clubs will appear here. Join a club to get started!
                            </Text>
                        </View>
                    )}
                </View>
                
                {/* Featured Clubs Section (Auto-scrolling) */}
                {featuredClubs.length > 0 && (
                    <View style={styles.sectionContainer}>
                        <View style={styles.sectionHeader}>
                            <Text style={styles.sectionTitle}>Featured Clubs</Text>
                            <TouchableOpacity 
                                onPress={() => {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                    router.push("/clubs");
                                }}
                            >
                                <Text style={styles.linkText}>See All</Text>
                            </TouchableOpacity>
                        </View>
                        <FlatList
                            ref={clubsListRef}
                            data={featuredClubs}
                            renderItem={renderFeaturedClubItem}
                            keyExtractor={item => item.id}
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            snapToInterval={width * 0.65 + 16}
                            decelerationRate="fast"
                            contentContainerStyle={styles.featuredListContainer}
                        />
                    </View>
                )}
            </ScrollView>

            {/* Filter Modal */}
            <Modal
                visible={showFilterModal}
                transparent={true}
                animationType="fade"
                onRequestClose={() => setShowFilterModal(false)}
            >
                <TouchableWithoutFeedback onPress={() => setShowFilterModal(false)}>
                    <View style={styles.modalOverlay}>
                        <TouchableWithoutFeedback>
                            <View style={styles.modalContainer}>
                                <View style={styles.modalHeader}>
                                    <Text style={styles.modalTitle}>Filter Events</Text>
                                    <TouchableOpacity 
                                        onPress={() => setShowFilterModal(false)}
                                        style={styles.closeButton}
                                    >
                                        <Ionicons name="close" size={24} color={colors.textSecondary} />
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
                                                    Haptics.selectionAsync();
                                                    setEventLimit(option);
                                                    setShowFilterModal(false);
                                                }}
                                                activeOpacity={0.8}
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
                        </TouchableWithoutFeedback>
                    </View>
                </TouchableWithoutFeedback>
            </Modal>
        </KeyboardAvoidingView>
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
    centered: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
    },
    loadingText: {
        marginTop: 16,
        fontSize: 16,
        color: colors.textSecondary,
        fontWeight: '500',
    },
    scrollView: {
        flex: 1,
    },
    scrollContentContainer: {
        paddingBottom: 24,
    },
    header: {
        paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0,
        paddingBottom: 48,
        paddingHorizontal: 24,
        borderBottomLeftRadius: 36,
        borderBottomRightRadius: 36,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.2,
        shadowRadius: 10,
        elevation: 10,
    },
    headerContent: {
        marginTop: 24,
    },
    title: {
        fontSize: 40,
        fontWeight: "800",
        color: colors.textPrimary,
        marginBottom: 4,
    },
    subtitle: {
        fontSize: 16,
        color: colors.textPrimary,
        fontWeight: '500',
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surface,
        borderRadius: 16,
        paddingHorizontal: 16,
        paddingVertical: 12,
        marginTop: -32,
        marginBottom: 24,
        marginHorizontal: 24,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 8,
    },
    searchIcon: {
        marginRight: 12,
    },
    clearSearchButton: {
        padding: 4,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        color: colors.textPrimary,
        fontWeight: '500',
    },
    sectionContainer: {
        marginBottom: 32,
        paddingHorizontal: 24,
    },
    sectionHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 22,
        fontWeight: "700",
        color: colors.textPrimary,
    },
    linkText: {
        color: colors.primary,
        fontWeight: '600',
        fontSize: 16,
    },
    eventsHorizontalList: {
        paddingVertical: 8,
        paddingLeft: 4,
    },
    eventItem: {
        backgroundColor: colors.card,
        borderRadius: 20,
        padding: 24,
        marginRight: 16,
        width: width * 0.75, // Adjust card width
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 6,
    },
    pastEventItem: {
        opacity: 0.6,
    },
    eventDetails: {
        flex: 1,
    },
    eventClub: {
        fontSize: 14,
        color: colors.textSecondary,
        fontWeight: '500',
        marginBottom: 4,
    },
    eventTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: colors.textPrimary,
        marginBottom: 8,
    },
    eventTime: {
        fontSize: 13,
        color: colors.textSecondary,
        marginBottom: 12,
        flexDirection: 'row',
        alignItems: 'center',
    },
    countdownContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 16,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: colors.divider,
    },
    countdownText: {
        fontSize: 14,
        color: colors.accentGreen,
        fontWeight: "500",
        marginLeft: 4,
    },
    featuredListContainer: {
        paddingVertical: 8,
        paddingLeft: 4,
    },
    featuredClubCard: {
        backgroundColor: colors.card,
        width: width * 0.65,
        marginRight: 16,
        borderRadius: 20,
        overflow: 'hidden',
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 6,
    },
    featuredClubImageContainer: {
        height: 120,
        backgroundColor: colors.surface,
    },
    featuredClubImage: {
        width: '100%',
        height: '100%',
    },
    featuredClubAvatar: {
        width: '100%',
        height: '100%',
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: colors.divider,
    },
    featuredClubAvatarText: {
        color: colors.primary,
        fontSize: 36,
        fontWeight: 'bold',
    },
    featuredClubInfo: {
        padding: 16,
    },
    featuredClubName: {
        fontSize: 18,
        fontWeight: '600',
        color: colors.textPrimary,
        marginBottom: 8,
    },
    featuredClubDescription: {
        fontSize: 13,
        color: colors.textSecondary,
        lineHeight: 18,
        marginBottom: 12,
    },
    featuredClubFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingBottom: 16,
    },
    statItem: {
        flexDirection: "row",
        alignItems: "center",
    },
    statText: {
        fontSize: 14,
        color: colors.textSecondary,
        marginLeft: 4,
    },
    feedControls: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    sortButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surface,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
    },
    sortButtonText: {
        color: colors.primary,
        fontSize: 14,
        fontWeight: '600',
        marginRight: 4,
    },
    filterButton: {
        backgroundColor: colors.surface,
        padding: 8,
        borderRadius: 12,
    },
    listContainer: {
        paddingVertical: 4,
    },
    emptyEventsState: {
        backgroundColor: colors.card,
        borderRadius: 16,
        padding: 32,
        alignItems: "center",
        justifyContent: "center",
        marginTop: 8,
    },
    emptyStateTitle: {
        fontSize: 18,
        fontWeight: "600",
        color: colors.textPrimary,
        marginTop: 16,
    },
    emptyStateText: {
        fontSize: 14,
        color: colors.textSecondary,
        marginTop: 8,
        textAlign: "center",
        maxWidth: "80%",
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.7)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    modalContainer: {
        backgroundColor: colors.surface,
        borderRadius: 16,
        width: '90%',
        maxWidth: 400,
        padding: 24,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
        elevation: 5,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    modalTitle: {
        fontSize: 22,
        fontWeight: '700',
        color: colors.textPrimary,
    },
    closeButton: {
        padding: 4,
    },
    modalSection: {
        marginBottom: 20,
    },
    filterLabel: {
        fontSize: 16,
        color: colors.textSecondary,
        fontWeight: '600',
        marginBottom: 12,
    },
    filterOptions: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    filterOption: {
        backgroundColor: colors.divider,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 12,
    },
    selectedFilterOption: {
        backgroundColor: colors.primary,
    },
    filterOptionText: {
        color: colors.textPrimary,
        fontWeight: '500',
    },
    selectedFilterOptionText: {
        color: colors.surface,
    },
});