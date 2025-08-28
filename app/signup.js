import React, { useState, useEffect } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    Alert,
    SafeAreaView,
    ActivityIndicator,
    Modal,
    FlatList,
    KeyboardAvoidingView,
    Platform,
} from "react-native";
import { router } from "expo-router";
import { createUserWithEmailAndPassword, onAuthStateChanged } from "firebase/auth";
import { auth, db } from "./firebase";
import { collection, doc, setDoc } from "firebase/firestore";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons, Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

export default function SignupPage() {
    const [formData, setFormData] = useState({
        firstName: "",
        lastName: "",
        email: "",
        department: "",
        rollNumber: "",
        password: "",
        confirmPassword: "",
        bio: "",
        skills: [],
        projects: []
    });

    const [selectedDepartment, setSelectedDepartment] = useState("");
    const [newSkill, setNewSkill] = useState("");
    const [newProject, setNewProject] = useState({
        name: "",
        description: ""
    });
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const [showDepartmentModal, setShowDepartmentModal] = useState(false);
    const [activeSection, setActiveSection] = useState("basic");

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            if (user) {
                await AsyncStorage.setItem("userToken", user.uid);
                router.replace("/dashboard");
            }
        });
        return unsubscribe;
    }, []);

    const departments = [
        { value: "cs", label: "Computer Science" },
        { value: "ee", label: "Electrical Engineering" },
        { value: "me", label: "Mechanical Engineering" },
        { value: "ba", label: "Business Administration" },
        { value: "mnc", label: "Mathematics and Computing" },
        { value: "ai", label: "Artificial Intelligence" },
        { value: "ec", label: "Electronics and Communication Engineering" },
        { value: "ce", label: "Civil Engineering" },
        { value: "ep", label: "Engineering Physics" },
        { value: "other", label: "Other" }
    ];

    const handleInputChange = (field, value) => {
        setFormData(prev => ({
            ...prev,
            [field]: value
        }));
    };

    const handleProjectChange = (field, value) => {
        setNewProject(prev => ({
            ...prev,
            [field]: value
        }));
    };

    const addSkill = () => {
        if (newSkill.trim() && !formData.skills.includes(newSkill.trim())) {
            setFormData(prev => ({
                ...prev,
                skills: [...prev.skills, newSkill.trim()]
            }));
            setNewSkill("");
        }
    };

    const removeSkill = (skillToRemove) => {
        setFormData(prev => ({
            ...prev,
            skills: prev.skills.filter(skill => skill !== skillToRemove)
        }));
    };

    const addProject = () => {
        if (newProject.name.trim()) {
            setFormData(prev => ({
                ...prev,
                projects: [...prev.projects, {
                    name: newProject.name.trim(),
                    description: newProject.description.trim(),
                    createdAt: new Date().toISOString()
                }]
            }));
            setNewProject({ name: "", description: "" });
        }
    };

    const removeProject = (indexToRemove) => {
        setFormData(prev => ({
            ...prev,
            projects: prev.projects.filter((_, index) => index !== indexToRemove)
        }));
    };

    const validateForm = () => {
        if (!formData.firstName || !formData.lastName || !formData.email ||
            !selectedDepartment || !formData.password || !formData.confirmPassword || !formData.rollNumber) {
            Alert.alert("Error", "Please fill in all required fields");
            return false;
        }

        if (formData.password !== formData.confirmPassword) {
            Alert.alert("Error", "Passwords do not match");
            return false;
        }

        if (formData.password.length < 6) {
            Alert.alert("Error", "Password must be at least 6 characters long");
            return false;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(formData.email)) {
            Alert.alert("Error", "Please enter a valid email address");
            return false;
        }

        if (!formData.email.endsWith("@iitp.ac.in")) {
            Alert.alert("Error", "Please enter a valid IIT Patna email address");
            return false;
        }

        return true;
    };

    const getFriendlyError = (code) => {
        switch (code) {
            case "auth/email-already-in-use":
                return "This email is already registered";
            case "auth/invalid-email":
                return "Invalid email format";
            case "auth/weak-password":
                return "Password is too weak";
            case "auth/network-request-failed":
                return "Network error. Please check your connection";
            default:
                return "Something went wrong. Try again.";
        }
    };

    const handleSignup = async () => {
        if (!validateForm()) {
            return;
        }

        setIsLoading(true);
        setError("");

        try {
            const userCredential = await createUserWithEmailAndPassword(
                auth,
                formData.email,
                formData.password
            );

            const userData = {
                uid: userCredential.user.uid,
                firstName: formData.firstName,
                lastName: formData.lastName,
                email: formData.email,
                rollNumber: formData.rollNumber,
                department: selectedDepartment,
                bio: formData.bio || "",
                skills: formData.skills,
                projects: formData.projects,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            };

            const userRef = doc(collection(db, "users"), userCredential.user.uid);
            await setDoc(userRef, userData);

            await AsyncStorage.setItem("userData", JSON.stringify(userData));

            console.log("User created successfully:", userData);

        } catch (error) {
            console.error("Signup error:", error);
            setError(getFriendlyError(error.code));
            setIsLoading(false);
        }
    };

    const renderBasicInfoSection = () => (
        <>
            <View style={styles.nameRow}>
                <View style={styles.nameField}>
                    <Text style={styles.label}>First Name*</Text>
                    <View style={styles.inputContainer}>
                        <Ionicons name="person-outline" size={20} color="#9ca3af" style={styles.inputIcon} />
                        <TextInput
                            style={styles.input}
                            placeholder="John"
                            placeholderTextColor="#9ca3af"
                            value={formData.firstName}
                            onChangeText={(text) => handleInputChange("firstName", text)}
                            editable={!isLoading}
                        />
                    </View>
                </View>
                <View style={styles.nameField}>
                    <Text style={styles.label}>Last Name*</Text>
                    <View style={styles.inputContainer}>
                        <Ionicons name="person-outline" size={20} color="#9ca3af" style={styles.inputIcon} />
                        <TextInput
                            style={styles.input}
                            placeholder="Doe"
                            placeholderTextColor="#9ca3af"
                            value={formData.lastName}
                            onChangeText={(text) => handleInputChange("lastName", text)}
                            editable={!isLoading}
                        />
                    </View>
                </View>
            </View>

            <View style={styles.field}>
                <Text style={styles.label}>Institutional Email*</Text>
                <View style={styles.inputContainer}>
                    <Ionicons name="mail-outline" size={20} color="#9ca3af" style={styles.inputIcon} />
                    <TextInput
                        style={styles.input}
                        placeholder="student@iitp.ac.in"
                        placeholderTextColor="#9ca3af"
                        value={formData.email}
                        onChangeText={(text) => handleInputChange("email", text)}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        editable={!isLoading}
                    />
                </View>
            </View>

            <View style={styles.field}>
                <Text style={styles.label}>Roll Number*</Text>
                <View style={styles.inputContainer}>
                    <Ionicons name="id-card-outline" size={20} color="#9ca3af" style={styles.inputIcon} />
                    <TextInput
                        style={styles.input}
                        placeholder="2403mc69"
                        placeholderTextColor="#9ca3af"
                        value={formData.rollNumber}
                        onChangeText={(text) => handleInputChange("rollNumber", text)}
                        autoCapitalize="none"
                        editable={!isLoading}
                    />
                </View>
            </View>

            <View style={styles.field}>
                <Text style={styles.label}>Department*</Text>
                <TouchableOpacity
                    style={styles.departmentSelector}
                    onPress={() => setShowDepartmentModal(true)}
                    disabled={isLoading}
                    activeOpacity={0.8}
                >
                    <View style={styles.departmentTextContainer}>
                        <Ionicons name="school-outline" size={20} color="#9ca3af" style={styles.inputIcon} />
                        <Text style={[
                            styles.departmentText,
                            !selectedDepartment && styles.departmentPlaceholder
                        ]}>
                            {selectedDepartment || "Select your department"}
                        </Text>
                    </View>
                    <Feather name="chevron-down" size={20} color="#6b7280" />
                </TouchableOpacity>
            </View>

            <View style={styles.field}>
                <Text style={styles.label}>Password*</Text>
                <View style={styles.inputContainer}>
                    <Ionicons name="lock-closed-outline" size={20} color="#9ca3af" style={styles.inputIcon} />
                    <TextInput
                        style={styles.input}
                        placeholder="Enter your password"
                        placeholderTextColor="#9ca3af"
                        value={formData.password}
                        onChangeText={(text) => handleInputChange("password", text)}
                        secureTextEntry
                        editable={!isLoading}
                    />
                </View>
            </View>

            <View style={styles.field}>
                <Text style={styles.label}>Confirm Password*</Text>
                <View style={styles.inputContainer}>
                    <Ionicons name="lock-closed-outline" size={20} color="#9ca3af" style={styles.inputIcon} />
                    <TextInput
                        style={styles.input}
                        placeholder="Confirm your password"
                        placeholderTextColor="#9ca3af"
                        value={formData.confirmPassword}
                        onChangeText={(text) => handleInputChange("confirmPassword", text)}
                        secureTextEntry
                        editable={!isLoading}
                    />
                </View>
            </View>

            <TouchableOpacity
                style={styles.nextButton}
                onPress={() => setActiveSection("skills")}
                disabled={isLoading}
                activeOpacity={0.8}
            >
                <Text style={styles.nextButtonText}>Next: Add Skills</Text>
            </TouchableOpacity>
        </>
    );

    const renderSkillsSection = () => (
        <>
            <View style={styles.field}>
                <Text style={styles.label}>Bio (Optional)</Text>
                <TextInput
                    style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
                    placeholder="Tell us about yourself..."
                    placeholderTextColor="#9ca3af"
                    value={formData.bio}
                    onChangeText={(text) => handleInputChange("bio", text)}
                    multiline
                    editable={!isLoading}
                />
            </View>
            <Text style={styles.sectionTitle}>Add Your Skills (Optional)</Text>

            <View style={styles.skillsContainer}>
                {formData.skills.map((skill, index) => (
                    <View key={index} style={styles.skillItem}>
                        <Text style={styles.skillText}>{skill}</Text>
                        <TouchableOpacity
                            style={styles.removeSkillButton}
                            onPress={() => removeSkill(skill)}
                            disabled={isLoading}
                        >
                            <Feather name="x" size={16} color="#ef4444" />
                        </TouchableOpacity>
                    </View>
                ))}
            </View>

            <View style={styles.addInputRow}>
                <TextInput
                    style={styles.addInput}
                    placeholder="e.g., Python, UI/UX"
                    placeholderTextColor="#9ca3af"
                    value={newSkill}
                    onChangeText={setNewSkill}
                    onSubmitEditing={addSkill}
                    editable={!isLoading}
                    returnKeyType="done"
                />
                <TouchableOpacity
                    style={[styles.addButton, (!newSkill.trim() || isLoading) && styles.addButtonDisabled]}
                    onPress={addSkill}
                    disabled={!newSkill.trim() || isLoading}
                >
                    <Text style={styles.addButtonText}>Add</Text>
                </TouchableOpacity>
            </View>

            <View style={styles.navigationButtons}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => setActiveSection("basic")}
                    disabled={isLoading}
                    activeOpacity={0.8}
                >
                    <Ionicons name="arrow-back" size={20} color="#2563eb" />
                    <Text style={styles.backButtonText}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={styles.nextButton}
                    onPress={() => setActiveSection("projects")}
                    disabled={isLoading}
                    activeOpacity={0.8}
                >
                    <Text style={styles.nextButtonText}>Next: Add Projects</Text>
                    <Ionicons name="arrow-forward" size={20} color="white" />
                </TouchableOpacity>
            </View>
        </>
    );

    const renderProjectsSection = () => (
        <>
            <Text style={styles.sectionTitle}>Add Your Projects (Optional)</Text>

            {formData.projects.map((project, index) => (
                <View key={index} style={styles.projectItem}>
                    <View style={styles.projectInfo}>
                        <Text style={styles.projectName}>{project.name}</Text>
                        {project.description ? (
                            <Text style={styles.projectDescription}>{project.description}</Text>
                        ) : null}
                    </View>
                    <TouchableOpacity
                        style={styles.removeProjectButton}
                        onPress={() => removeProject(index)}
                        disabled={isLoading}
                    >
                        <Feather name="trash-2" size={20} color="#ef4444" />
                    </TouchableOpacity>
                </View>
            ))}

            <View style={styles.field}>
                <Text style={styles.label}>Project Name</Text>
                <TextInput
                    style={styles.input}
                    placeholder="Project title"
                    placeholderTextColor="#9ca3af"
                    value={newProject.name}
                    onChangeText={(text) => handleProjectChange("name", text)}
                    editable={!isLoading}
                />
            </View>

            <View style={styles.field}>
                <Text style={styles.label}>Description (Optional)</Text>
                <TextInput
                    style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
                    placeholder="Project description"
                    placeholderTextColor="#9ca3af"
                    value={newProject.description}
                    onChangeText={(text) => handleProjectChange("description", text)}
                    multiline
                    editable={!isLoading}
                />
            </View>

            <TouchableOpacity
                style={[styles.addProjectButton, (!newProject.name.trim() || isLoading) && styles.addButtonDisabled]}
                onPress={addProject}
                disabled={!newProject.name.trim() || isLoading}
                activeOpacity={0.8}
            >
                <Text style={styles.addProjectButtonText}>Add Project</Text>
            </TouchableOpacity>

            <View style={styles.navigationButtons}>
                <TouchableOpacity
                    style={styles.backButton}
                    onPress={() => setActiveSection("skills")}
                    disabled={isLoading}
                    activeOpacity={0.8}
                >
                    <Ionicons name="arrow-back" size={20} color="#2563eb" />
                    <Text style={styles.backButtonText}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.signupButton, isLoading && styles.signupButtonDisabled]}
                    onPress={handleSignup}
                    disabled={isLoading}
                    activeOpacity={0.8}
                >
                    {isLoading ? (
                        <ActivityIndicator size="small" color="white" />
                    ) : (
                        <Text style={styles.signupButtonText}>Complete Sign Up</Text>
                    )}
                </TouchableOpacity>
            </View>
        </>
    );

    const getProgressStepStyle = (step) => {
        if (activeSection === step) {
            return styles.activeStep;
        }
        if (step === "skills" && activeSection === "projects") {
            return styles.activeStep;
        }
        return {};
    };

    const getProgressLineStyle = (section) => {
        if (activeSection === "skills" && section === "skills") {
            return styles.activeLine;
        }
        if (activeSection === "projects") {
            return styles.activeLine;
        }
        return {};
    };

    return (
        <SafeAreaView style={styles.container}>
            <LinearGradient
                colors={['#6366f1', '#8b5cf6']}
                style={styles.headerBackground}
            />
            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
            >
                <ScrollView contentContainerStyle={styles.scrollContainer}>
                    <View style={styles.card}>
                        {/* Header */}
                        <View style={styles.header}>
                            <View style={styles.iconContainer}>
                                <Text style={styles.icon}>🎓</Text>
                            </View>
                            <Text style={styles.title}>Join Our Community</Text>
                            <Text style={styles.subtitle}>Create your institutional account</Text>
                        </View>

                        {/* Progress Indicator */}
                        <View style={styles.progressBar}>
                            <TouchableOpacity style={styles.progressStepContainer} onPress={() => setActiveSection('basic')}>
                                <View style={[styles.progressStep, getProgressStepStyle("basic")]}>
                                    <Text style={styles.progressText}>1</Text>
                                </View>
                                <Text style={[styles.progressLabel, activeSection === "basic" && styles.activeProgressLabel]}>Basic Info</Text>
                            </TouchableOpacity>
                            <View style={[styles.progressLine, getProgressLineStyle("skills")]} />
                            <TouchableOpacity style={styles.progressStepContainer} onPress={() => setActiveSection('skills')}>
                                <View style={[styles.progressStep, getProgressStepStyle("skills")]}>
                                    <Text style={styles.progressText}>2</Text>
                                </View>
                                <Text style={[styles.progressLabel, activeSection === "skills" && styles.activeProgressLabel]}>Skills</Text>
                            </TouchableOpacity>
                            <View style={[styles.progressLine, getProgressLineStyle("projects")]} />
                            <TouchableOpacity style={styles.progressStepContainer} onPress={() => setActiveSection('projects')}>
                                <View style={[styles.progressStep, getProgressStepStyle("projects")]}>
                                    <Text style={styles.progressText}>3</Text>
                                </View>
                                <Text style={[styles.progressLabel, activeSection === "projects" && styles.activeProgressLabel]}>Projects</Text>
                            </TouchableOpacity>
                        </View>

                        {/* Form Sections */}
                        <View style={styles.form}>
                            {error ? <Text style={styles.errorText}>{error}</Text> : null}

                            {activeSection === "basic" && renderBasicInfoSection()}
                            {activeSection === "skills" && renderSkillsSection()}
                            {activeSection === "projects" && renderProjectsSection()}
                        </View>

                        {/* Footer */}
                        <View style={styles.footer}>
                            <Text style={styles.footerText}>
                                Already have an account?{" "}
                                <Text
                                    style={styles.linkText}
                                    onPress={() => router.push("/login")}
                                >
                                    Sign in
                                </Text>
                            </Text>
                        </View>
                    </View>
                </ScrollView>
            </KeyboardAvoidingView>

            {/* Department Selection Modal */}
            <Modal
                visible={showDepartmentModal}
                transparent={true}
                animationType="slide"
                onRequestClose={() => setShowDepartmentModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <View style={styles.modalHeader}>
                            <Text style={styles.modalTitle}>Select Department</Text>
                            <TouchableOpacity
                                onPress={() => setShowDepartmentModal(false)}
                                style={styles.closeButton}
                            >
                                <Feather name="x" size={24} color="#6b7280" />
                            </TouchableOpacity>
                        </View>

                        <FlatList
                            data={departments}
                            keyExtractor={(item) => item.value}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    style={[
                                        styles.departmentItem,
                                        selectedDepartment === item.label && styles.selectedDepartmentItem
                                    ]}
                                    onPress={() => {
                                        setSelectedDepartment(item.label);
                                        handleInputChange("department", item.value);
                                        setShowDepartmentModal(false);
                                    }}
                                >
                                    <Text style={[
                                        styles.departmentItemText,
                                        selectedDepartment === item.label && styles.selectedDepartmentItemText
                                    ]}>
                                        {item.label}
                                    </Text>
                                    {selectedDepartment === item.label && (
                                        <Ionicons name="checkmark-circle-outline" size={24} color="#2563eb" />
                                    )}
                                </TouchableOpacity>
                            )}
                            showsVerticalScrollIndicator={false}
                            contentContainerStyle={{ paddingVertical: 10 }}
                        />
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#e0e7ff",
    },
    headerBackground: {
        position: 'absolute',
        width: '100%',
        height: 200,
        top: 0,
    },
    scrollContainer: {
        flexGrow: 1,
        justifyContent: "center",
        padding: 24,
    },
    card: {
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
    header: {
        alignItems: "center",
        marginBottom: 24,
    },
    iconContainer: {
        backgroundColor: "#e0e7ff",
        padding: 16,
        borderRadius: 50,
        marginBottom: 16,
    },
    icon: {
        fontSize: 36,
    },
    title: {
        fontSize: 28,
        fontWeight: "bold",
        color: "#1f2937",
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 16,
        color: "#6b7280",
        textAlign: "center",
    },
    progressBar: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginTop: 24,
        width: '100%',
    },
    progressStepContainer: {
        alignItems: 'center',
        flex: 1,
    },
    progressStep: {
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: "#e5e7eb",
        justifyContent: "center",
        alignItems: "center",
    },
    activeStep: {
        backgroundColor: "#2563eb",
    },
    progressText: {
        color: 'white',
        fontWeight: "bold",
    },
    progressLabel: {
        fontSize: 12,
        marginTop: 8,
        color: "#6b7280",
        fontWeight: '500',
    },
    activeProgressLabel: {
        color: "#2563eb",
        fontWeight: '700',
    },
    progressLine: {
        flex: 1,
        height: 3,
        backgroundColor: "#e5e7eb",
        marginHorizontal: -8, // Adjust to make line connect
    },
    activeLine: {
        backgroundColor: "#2563eb",
    },
    form: {
        marginTop: 20,
    },
    nameRow: {
        flexDirection: "row",
        gap: 12,
        marginBottom: 16,
    },
    nameField: {
        flex: 1,
    },
    field: {
        marginBottom: 16,
    },
    label: {
        fontSize: 14,
        fontWeight: "600",
        color: "#374151",
        marginBottom: 8,
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: "#d1d5db",
        borderRadius: 12,
        backgroundColor: "white",
        paddingHorizontal: 12,
    },
    inputIcon: {
        marginRight: 10,
    },
    input: {
        flex: 1,
        paddingVertical: 14,
        fontSize: 16,
        color: "#1f2937",
    },
    departmentSelector: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        borderWidth: 1,
        borderColor: "#d1d5db",
        borderRadius: 12,
        padding: 14,
        backgroundColor: "white",
    },
    departmentTextContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        flex: 1,
    },
    departmentText: {
        fontSize: 16,
        color: "#374151",
        flex: 1,
    },
    departmentPlaceholder: {
        color: "#9ca3af",
    },
    signupButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: "#2563eb",
        borderRadius: 12,
        padding: 16,
        flex: 1,
        marginLeft: 8,
    },
    signupButtonText: {
        color: "white",
        fontSize: 16,
        fontWeight: "600",
    },
    signupButtonDisabled: {
        opacity: 0.6,
    },
    errorText: {
        color: "#dc2626",
        fontSize: 14,
        textAlign: "center",
        marginBottom: 12,
    },
    footer: {
        alignItems: "center",
        marginTop: 24,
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
    // Modal Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: "rgba(0, 0, 0, 0.5)",
        justifyContent: "flex-end",
    },
    modalContent: {
        backgroundColor: "white",
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxHeight: "70%",
        minHeight: "50%",
    },
    modalHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: "#e5e7eb",
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: "600",
        color: "#1f2937",
    },
    closeButton: {
        padding: 4,
    },
    departmentItem: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: 16,
        paddingHorizontal: 20,
        borderBottomWidth: 1,
        borderBottomColor: "#f3f4f6",
    },
    selectedDepartmentItem: {
        backgroundColor: "#eff6ff",
    },
    departmentItemText: {
        fontSize: 16,
        color: "#374151",
    },
    selectedDepartmentItemText: {
        color: "#2563eb",
        fontWeight: "600",
    },
    // Skills Section
    sectionTitle: {
        fontSize: 20,
        fontWeight: "bold",
        color: "#1f2937",
        marginBottom: 16,
    },
    skillsContainer: {
        flexDirection: "row",
        flexWrap: "wrap",
        marginBottom: 16,
        gap: 8,
    },
    skillItem: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "#e0e7ff",
        borderRadius: 20,
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    skillText: {
        color: "#3730a3",
        fontWeight: "500",
    },
    removeSkillButton: {
        marginLeft: 6,
    },
    addInputRow: {
        flexDirection: "row",
        marginBottom: 16,
    },
    addInput: {
        flex: 1,
        borderWidth: 1,
        borderColor: "#d1d5db",
        borderRadius: 12,
        padding: 14,
        fontSize: 16,
        backgroundColor: "white",
        marginRight: 8,
        color: '#1f2937',
    },
    addButton: {
        backgroundColor: "#2563eb",
        borderRadius: 12,
        paddingHorizontal: 20,
        paddingVertical: 14,
        justifyContent: "center",
    },
    addButtonText: {
        color: "white",
        fontWeight: "600",
    },
    addButtonDisabled: {
        opacity: 0.6,
    },
    // Projects Section
    projectItem: {
        backgroundColor: "#f9fafb",
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#e5e7eb',
    },
    projectInfo: {
        flex: 1,
        marginRight: 12,
    },
    projectName: {
        fontSize: 16,
        fontWeight: "600",
        color: "#1f2937",
    },
    projectDescription: {
        fontSize: 14,
        color: "#4b5563",
        marginTop: 4,
    },
    removeProjectButton: {
        padding: 8,
    },
    addProjectButton: {
        backgroundColor: "#2563eb",
        borderRadius: 12,
        padding: 16,
        alignItems: "center",
        marginBottom: 16,
    },
    addProjectButtonText: {
        color: "white",
        fontWeight: "600",
    },
    // Navigation Buttons
    navigationButtons: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 16,
    },
    backButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: "#2563eb",
        borderRadius: 12,
        padding: 16,
        flex: 1,
        marginRight: 8,
        gap: 8,
    },
    backButtonText: {
        color: "#2563eb",
        fontWeight: "600",
    },
    nextButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: "#2563eb",
        borderRadius: 12,
        padding: 16,
        flex: 1,
        gap: 8,
    },
    nextButtonText: {
        color: "white",
        fontWeight: "600",
    },
});