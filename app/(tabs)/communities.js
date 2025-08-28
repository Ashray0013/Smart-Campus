import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    FlatList,
    Alert,
    ActivityIndicator,
    Image,
    SafeAreaView,
    StatusBar,
    Dimensions,
    RefreshControl,
    Platform
} from "react-native";
import { router } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { db, auth } from "../firebase";
import { doc, getDoc, collection, getDocs } from "firebase/firestore";

const { width } = Dimensions.get('window');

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


export default function Communities() {
    const [communities, setCommunities] = useState([]);
    const [userCommunity, setUserCommunity] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    const fetchCommunitiesAndUserCommunity = async () => {
        try {
            setLoading(true);
            const user = auth.currentUser;

            // Fetch all communities from the database
            const communitiesCollection = collection(db, "communites");
            const communitySnapshot = await getDocs(communitiesCollection);
            const communitiesData = communitySnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            setCommunities(communitiesData);

            // Check if the user is already a member of a community
            if (user) {
                const userDocRef = doc(db, "users", user.uid);
                const userDocSnap = await getDoc(userDocRef);
                if (userDocSnap.exists()) {
                    const userData = userDocSnap.data();
                    setUserCommunity(userData.community || null);
                }
            }
        } catch (error) {
            console.error("Error fetching data:", error);
            Alert.alert("Error", "Failed to fetch data.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleRefresh = () => {
        setRefreshing(true);
        fetchCommunitiesAndUserCommunity();
    };

    useEffect(() => {
        fetchCommunitiesAndUserCommunity();
    }, []);

    // Redirect user if they are already in a community
    if (userCommunity) {
        router.replace(`/communities/${userCommunity}`);
        return null; // Return null to prevent rendering anything before redirection
    }

    const renderCommunityItem = ({ item }) => (
        <TouchableOpacity
            style={styles.communityCard}
            onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push(`./../viewCommunity?communityId=${item.id}`);
            }}
            activeOpacity={0.7}
        >
            <LinearGradient
                colors={[colors.gradientStart, colors.gradientEnd]}
                style={styles.communityIconContainer}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
            >
                {item.icon ? (
                    <Ionicons name={item.icon} size={28} color={colors.textPrimary} />
                ) : (
                    <Text style={styles.communityIconText}>{item.name.charAt(0)}</Text>
                )}
            </LinearGradient>
            <View style={styles.communityInfo}>
                <Text style={styles.communityName}>{item.name}</Text>
                <Text style={styles.communityDescription} numberOfLines={2}>
                    {item.description}
                </Text>
                <View style={styles.mottoContainer}>
                    <Ionicons name="ribbon-outline" size={16} color={colors.primary} />
                    <Text style={styles.mottoText}>{item.motto}</Text>
                </View>
            </View>
            <Ionicons name="chevron-forward" size={24} color={colors.textSecondary} />
        </TouchableOpacity>
    );

    if (loading) {
        return (
            <SafeAreaView style={styles.loadingContainer}>
                <StatusBar barStyle="light-content" backgroundColor={colors.background} />
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={styles.loadingText}>Loading communities...</Text>
            </SafeAreaView>
        );
    }

    return (
        <View style={styles.container}>
            <StatusBar barStyle="light-content" backgroundColor={colors.background} />
            
            <LinearGradient
                colors={[colors.gradientStart, colors.gradientEnd]}
                style={styles.header}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
            >
                <SafeAreaView edges={['top']}>
                    <View style={styles.headerContent}>
                        <View style={styles.headerTextContainer}>
                            <Text style={styles.title}>Communities</Text>
                            <Text style={styles.subtitle}>Choose a community to explore and join</Text>
                        </View>
                        <View style={styles.headerIllustration}>
                            <Ionicons name="people" size={60} color="rgba(255,255,255,0.2)" />
                        </View>
                    </View>
                </SafeAreaView>
            </LinearGradient>

            <FlatList
                data={communities}
                renderItem={renderCommunityItem}
                keyExtractor={item => item.id}
                contentContainerStyle={styles.listContainer}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={handleRefresh}
                        colors={[colors.primary]}
                        tintColor={colors.primary}
                    />
                }
                ListHeaderComponent={
                    <Text style={styles.listHeader}>Available Communities</Text>
                }
                ListFooterComponent={
                    <View style={styles.footer}>
                        <Text style={styles.footerText}>Pull down to refresh</Text>
                    </View>
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: colors.background,
    },
    loadingText: {
        marginTop: 16,
        fontSize: 16,
        color: colors.textSecondary,
        fontWeight: '500',
    },
    header: {
        paddingBottom: 32,
        paddingHorizontal: 24,
        paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight + 16 : 16,
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 12,
        elevation: 8,
    },
    headerContent: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    headerTextContainer: {
        flex: 1,
    },
    headerIllustration: {
        marginLeft: 16,
    },
    title: {
        fontSize: 32,
        fontWeight: "800",
        color: colors.textPrimary,
        marginBottom: 4,
    },
    subtitle: {
        fontSize: 16,
        color: colors.textPrimary,
        fontWeight: '500',
        opacity: 0.9,
    },
    listContainer: {
        padding: 16,
        paddingBottom: 24,
    },
    listHeader: {
        fontSize: 18,
        fontWeight: '600',
        color: colors.textSecondary,
        marginBottom: 16,
        marginLeft: 8,
    },
    communityCard: {
        backgroundColor: colors.card,
        borderRadius: 16,
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        marginBottom: 12,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 6,
        elevation: 2,
        borderWidth: 1,
        borderColor: colors.divider,
    },
    communityIconContainer: {
        width: 56,
        height: 56,
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    communityIconText: {
        fontSize: 24,
        fontWeight: "bold",
        color: colors.textPrimary
    },
    communityInfo: {
        flex: 1,
    },
    communityName: {
        fontSize: 18,
        fontWeight: '700',
        color: colors.textPrimary,
        marginBottom: 4,
    },
    communityDescription: {
        fontSize: 14,
        color: colors.textSecondary,
        marginBottom: 8,
        lineHeight: 20,
    },
    mottoContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
    },
    mottoText: {
        fontSize: 13,
        color: colors.primary,
        fontWeight: '600',
        marginLeft: 6,
    },
    footer: {
        alignItems: 'center',
        paddingVertical: 16,
    },
    footerText: {
        fontSize: 14,
        color: colors.textSecondary,
        fontWeight: '500',
    },
});