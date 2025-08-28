import { View, Text, StyleSheet, Image, SafeAreaView, StatusBar, ScrollView } from "react-native";
import { TouchableOpacity } from "react-native";
import { useRouter } from "expo-router";
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';

export default function HomeScreen() {
  const router = useRouter();
  
  return (
    <LinearGradient
      colors={['#4c669f', '#3b5998', '#192f6a']}
      style={styles.container}
    >
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="light-content" />
        <ScrollView contentContainerStyle={styles.scrollViewContent}>
          <View style={styles.content}>
            <Image
              source={{ uri: 'https://cdn.example.com/smart-campus-logo.png' }} // Replace with your logo URL
              style={styles.logo}
            />
            <Text style={styles.title}>Welcome to Smart Campus</Text>
            <Text style={styles.subtitle}>Your digital campus experience starts here.</Text>
            
            <View style={styles.infoBox}>
              <Text style={styles.infoTitle}>About This App</Text>
              <Text style={styles.infoText}>
                Smart Campus is a centralized platform designed to connect students with their academic community and essential campus services. It provides access to academic resources, event information, and community hubs like NSS, NCC, and NSO.
              </Text>
            </View>

            <View style={styles.infoBox}>
              <Text style={styles.infoTitle}>Conditions for Use</Text>
              <Text style={styles.infoText}>
                By using this application, you agree to our Terms of Service and Privacy Policy. Access is restricted to registered students, faculty, and staff of the institution. Unauthorized use is strictly prohibited.
              </Text>
            </View>
          </View>
          
          <View style={styles.buttonContainer}>
            <TouchableOpacity 
              style={styles.primaryButton}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                router.push("/login");
              }}
            >
              <Text style={styles.buttonText}>Log In</Text>
            </TouchableOpacity>
            
            <TouchableOpacity 
              style={styles.secondaryButton}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push("/signup");
              }}
            >
              <Text style={styles.secondaryButtonText}>Create Account</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
  },
  safeArea: {
    flex: 1,
  },
  scrollViewContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 40,
    paddingHorizontal: 0,
    backgroundColor: '#192f6a', // Dark background color
  },
  content: {
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  logo: {
    width: 100, // Reduced size
    height: 100, // Reduced size
    resizeMode: 'contain',
    marginBottom: 20,
  },
  title: { 
    fontSize: 28, // Reduced size
    fontWeight: "bold",
    color: 'white',
    marginBottom: 8,
    textAlign: 'center'
  },
  subtitle: { 
    fontSize: 16, // Reduced size
    color: "#e0e0e0",
    marginBottom: 30,
    textAlign: 'center'
  },
  infoBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 10,
    padding: 15,
    width: '100%',
    marginBottom: 20,
  },
  infoTitle: {
    fontSize: 14, // Reduced size
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 5,
  },
  infoText: {
    fontSize: 12, // Reduced size
    color: '#e0e0e0',
    lineHeight: 18,
  },
  buttonContainer: {
    width: '100%',
    paddingHorizontal: 20,
    marginTop: 20,
    alignItems: 'center'
  },
  primaryButton: {
    backgroundColor: 'white',
    paddingVertical: 14, // Reduced padding
    paddingHorizontal: 20, // Reduced padding
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
    marginBottom: 10,
  },
  secondaryButton: {
    backgroundColor: 'transparent',
    paddingVertical: 14, // Reduced padding
    paddingHorizontal: 20, // Reduced padding
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
    borderWidth: 1.5, // Reduced border width
    borderColor: 'white',
  },
  buttonText: {
    color: '#192f6a',
    fontWeight: 'bold',
    fontSize: 18, // Reduced font size
  },
  secondaryButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16, // Reduced font size
  }
});