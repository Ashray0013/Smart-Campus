import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Alert, Platform, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

export default function Settings() {
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [darkModeEnabled, setDarkModeEnabled] = useState(false);

  const toggleNotifications = () => {
    Haptics.selectionAsync();
    setNotificationsEnabled(previousState => !previousState);
  };

  const toggleDarkMode = () => {
    Haptics.selectionAsync();
    setDarkModeEnabled(previousState => !previousState);
    // You would integrate your theme switching logic here
  };

  const handleLogout = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      "Sign Out",
      "Are you sure you want to sign out?",
      [
        {
          text: "Cancel",
          style: "cancel"
        },
        {
          text: "Sign Out",
          onPress: () => {
            // Your sign-out logic goes here
            // e.g., signOut(auth); AsyncStorage.removeItem('user');
            router.replace('/login');
          },
          style: 'destructive'
        }
      ]
    );
  };
  
  const handleNavigation = (path) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push(path);
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#f9fafb" />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        
        {/* Account Settings Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Account</Text>
          <View style={styles.optionList}>
            <TouchableOpacity style={styles.optionItem} onPress={() => handleNavigation('/profile')}>
              <MaterialCommunityIcons name="account-edit-outline" size={24} color="#2563eb" />
              <Text style={styles.optionText}>Edit Profile</Text>
              <MaterialCommunityIcons name="chevron-right" size={24} color="#a1a1a9" style={styles.arrowIcon} />
            </TouchableOpacity>
            <View style={styles.optionItem}>
              <MaterialCommunityIcons name="email-outline" size={24} color="#2563eb" />
              <Text style={styles.optionText}>Change Email</Text>
              <MaterialCommunityIcons name="chevron-right" size={24} color="#a1a1a9" style={styles.arrowIcon} />
            </View>
            <View style={[styles.optionItem, styles.lastOptionItem]}>
              <MaterialCommunityIcons name="lock-outline" size={24} color="#2563eb" />
              <Text style={styles.optionText}>Change Password</Text>
              <MaterialCommunityIcons name="chevron-right" size={24} color="#a1a1a9" style={styles.arrowIcon} />
            </View>
          </View>
        </View>

        {/* App Preferences Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>App Preferences</Text>
          <View style={styles.optionList}>
            <View style={styles.optionItem}>
              <MaterialCommunityIcons name="bell-outline" size={24} color="#2563eb" />
              <Text style={styles.optionText}>Notifications</Text>
              <Switch
                onValueChange={toggleNotifications}
                value={notificationsEnabled}
                trackColor={{ false: "#e5e7eb", true: "#2563eb" }}
                thumbColor={"#fff"}
                style={styles.switch}
              />
            </View>
            <View style={[styles.optionItem, styles.lastOptionItem]}>
              <MaterialCommunityIcons name="theme-light-dark" size={24} color="#2563eb" />
              <Text style={styles.optionText}>Dark Mode</Text>
              <Switch
                onValueChange={toggleDarkMode}
                value={darkModeEnabled}
                trackColor={{ false: "#e5e7eb", true: "#2563eb" }}
                thumbColor={"#fff"}
                style={styles.switch}
              />
            </View>
          </View>
        </View>
        
        {/* Support & Legal Section */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Support & Legal</Text>
          <View style={styles.optionList}>
            <TouchableOpacity style={styles.optionItem} onPress={() => handleNavigation('/help')}>
              <MaterialCommunityIcons name="help-circle-outline" size={24} color="#2563eb" />
              <Text style={styles.optionText}>Help & Support</Text>
              <MaterialCommunityIcons name="chevron-right" size={24} color="#a1a1a9" style={styles.arrowIcon} />
            </TouchableOpacity>
            <View style={[styles.optionItem, styles.lastOptionItem]}>
              <MaterialCommunityIcons name="file-document-outline" size={24} color="#2563eb" />
              <Text style={styles.optionText}>Terms of Service</Text>
              <MaterialCommunityIcons name="chevron-right" size={24} color="#a1a1a9" style={styles.arrowIcon} />
            </View>
          </View>
        </View>

        {/* Logout Button */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <MaterialCommunityIcons name="logout" size={20} color="#ef4444" />
          <Text style={styles.logoutButtonText}>Sign Out</Text>
        </TouchableOpacity>
        
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#6b7280',
    marginBottom: 12,
    textTransform: 'uppercase',
  },
  optionList: {
    backgroundColor: 'white',
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    overflow: 'hidden',
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  lastOptionItem: {
    borderBottomWidth: 0,
  },
  optionText: {
    flex: 1,
    fontSize: 16,
    color: '#1f2937',
    marginLeft: 16,
    fontWeight: '500',
  },
  arrowIcon: {
    marginLeft: 10,
  },
  switch: {
    // Custom switch styling can be added here if needed
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#fecaca',
    paddingVertical: 16,
    borderRadius: 12,
    marginTop: 24,
  },
  logoutButtonText: {
    color: '#ef4444',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 12,
  },
});