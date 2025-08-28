import React, { useState, useEffect } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    ActivityIndicator,
    SafeAreaView,
    ScrollView,
    Alert
} from "react-native";
import { onAuthStateChanged, signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "./firebase";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { KeyboardAvoidingView } from "react-native";
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

export default function LoginPage() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [isPasswordVisible, setIsPasswordVisible] = useState(false);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (user) {
                await AsyncStorage.setItem("userToken", user.uid);
                router.replace("/dashboard");
            }
        });
        return unsubscribe;
    }, []);

    const validateForm = () => {
        if (!email.trim() || !password.trim()) {
            setError("Please fill in all fields.");
            return false;
        }

        if (!email.trim().endsWith("@iitp.ac.in")) {
            setError("Please use your IIT Patna email address.");
            return false;
        }

        if (password.length < 6) {
            setError("Password must be at least 6 characters long.");
            return false;
        }

        return true;
    };

    const getFriendlyError = (code) => {
        switch (code) {
            case "auth/user-not-found":
                return "No account found with this email.";
            case "auth/invalid-email":
                return "Invalid email format.";
            case "auth/wrong-password":
                return "Incorrect password.";
            case "auth/too-many-requests":
                return "Too many failed attempts. Try again later.";
            case "auth/network-request-failed":
                return "Network error. Please check your connection.";
            case "auth/user-disabled":
                return "This account has been disabled.";
            default:
                return "Something went wrong. Try again.";
        }
    };

    const handleLogin = async () => {
        if (!validateForm()) {
            return;
        }

        setIsLoading(true);
        setError("");

        try {
            const userCredential = await signInWithEmailAndPassword(auth, email.trim(), password.trim());
            const userData = {
                uid: userCredential.user.uid,
                email: userCredential.user.email,
            };
            await AsyncStorage.setItem("userData", JSON.stringify(userData));
            router.replace("/dashboard");
            console.log("Login successful");
        } catch (error) {
            console.error("Login error:", error);
            setError(getFriendlyError(error.code));
            setIsLoading(false);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <LinearGradient
                colors={['#6366f1', '#8b5cf6']}
                style={styles.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
            />
            <KeyboardAvoidingView style={styles.contentContainer} behavior="padding">
                <ScrollView contentContainerStyle={styles.scrollContent}>
                    <View style={styles.header}>
                        <View style={styles.logoContainer}>
                            <Text style={styles.logo}>🎓</Text>
                        </View>
                        <Text style={styles.title}>Welcome Back</Text>
                        <Text style={styles.subtitle}>Sign in to your institutional account</Text>
                    </View>

                    <View style={styles.formCard}>
                        {/* Email Field */}
                        <View style={styles.field}>
                            <Text style={styles.label}>Institutional Email</Text>
                            <TextInput
                                style={styles.input}
                                placeholder="name@iitp.ac.in"
                                value={email}
                                onChangeText={setEmail}
                                keyboardType="email-address"
                                autoCapitalize="none"
                                editable={!isLoading}
                                placeholderTextColor="#9ca3af"
                            />
                        </View>

                        {/* Password Field */}
                        <View style={styles.field}>
                            <Text style={styles.label}>Password</Text>
                            <View style={styles.passwordInputContainer}>
                                <TextInput
                                    style={styles.passwordInput}
                                    placeholder="Enter your password"
                                    value={password}
                                    onChangeText={setPassword}
                                    secureTextEntry={!isPasswordVisible}
                                    editable={!isLoading}
                                    placeholderTextColor="#9ca3af"
                                />
                                <TouchableOpacity
                                    style={styles.eyeIcon}
                                    onPress={() => setIsPasswordVisible(!isPasswordVisible)}
                                >
                                    <Ionicons
                                        name={isPasswordVisible ? "eye-off-outline" : "eye-outline"}
                                        size={20}
                                        color="#6b7280"
                                    />
                                </TouchableOpacity>
                            </View>
                        </View>

                        {/* Error Display */}
                        {error ? <Text style={styles.errorText}>{error}</Text> : null}

                        {/* Login Button */}
                        <TouchableOpacity
                            style={[styles.loginButton, isLoading && styles.loginButtonDisabled]}
                            onPress={handleLogin}
                            disabled={isLoading}
                        >
                            {isLoading ? (
                                <ActivityIndicator size="small" color="white" />
                            ) : (
                                <Text style={styles.loginButtonText}>Sign In</Text>
                            )}
                        </TouchableOpacity>
                    </View>

                    {/* Footer */}
                    <View style={styles.footer}>
                        <Text style={styles.footerText}>
                            Don't have an account?{" "}
                            <Text
                                style={styles.linkText}
                                onPress={() => router.push("/signup")}
                            >
                                Sign up
                            </Text>
                        </Text>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#f8fafc",
    },
    gradient: {
        position: 'absolute',
        left: 0,
        right: 0,
        top: 0,
        height: '50%',
        borderBottomLeftRadius: 50,
        borderBottomRightRadius: 50,
    },
    contentContainer: {
        flex: 1,
        justifyContent: 'center',
    },
    scrollContent: {
        flexGrow: 1,
        justifyContent: "center",
        padding: 24,
    },
    header: {
        alignItems: "center",
        marginBottom: 40,
        paddingTop: 50,
    },
    logoContainer: {
        backgroundColor: "rgba(255,255,255,0.2)",
        padding: 16,
        borderRadius: 50,
        marginBottom: 16,
    },
    logo: {
        fontSize: 48,
        color: 'white',
    },
    title: {
        fontSize: 32,
        fontWeight: "700",
        color: "white",
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 16,
        color: "#d1d5db",
        textAlign: "center",
    },
    formCard: {
        backgroundColor: "white",
        borderRadius: 16,
        padding: 24,
        shadowColor: "#000",
        shadowOffset: {
            width: 0,
            height: 4,
        },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 8,
    },
    field: {
        marginBottom: 20,
    },
    label: {
        fontSize: 16,
        fontWeight: "600",
        color: "#1f2937",
        marginBottom: 8,
    },
    input: {
        borderWidth: 1,
        borderColor: "#e5e7eb",
        borderRadius: 12,
        padding: 16,
        fontSize: 16,
        backgroundColor: "#f9fafb",
        color: "#1f2937",
    },
    passwordInputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: "#e5e7eb",
        borderRadius: 12,
        backgroundColor: "#f9fafb",
        paddingRight: 16,
    },
    passwordInput: {
        flex: 1,
        padding: 16,
        fontSize: 16,
        color: "#1f2937",
    },
    eyeIcon: {
        padding: 4,
    },
    loginButton: {
        backgroundColor: "#2563eb",
        borderRadius: 12,
        padding: 18,
        alignItems: "center",
        marginTop: 20,
        flexDirection: 'row',
        justifyContent: 'center',
    },
    loginButtonDisabled: {
        opacity: 0.6,
    },
    loginButtonText: {
        color: "white",
        fontSize: 18,
        fontWeight: "700",
    },
    errorText: {
        color: "#ef4444",
        fontSize: 14,
        textAlign: "center",
        marginBottom: 12,
    },
    footer: {
        alignItems: "center",
        marginTop: 30,
    },
    footerText: {
        fontSize: 14,
        color: "#6b7280",
        textAlign: "center",
    },
    linkText: {
        color: "#2563eb",
        fontWeight: "600",
    },
});