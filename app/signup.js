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
  FlatList
} from "react-native";
import { router } from "expo-router";
import { createUserWithEmailAndPassword, onAuthStateChanged } from "firebase/auth";
import { auth, db } from "./firebase";
import { collection, doc, setDoc } from "firebase/firestore";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function SignupPage() {
  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    department: "",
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
  const [activeSection, setActiveSection] = useState("basic"); // 'basic', 'skills', 'projects'

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        await AsyncStorage.setItem("userToken", user.uid);
        router.replace("/index"); // Redirect to main app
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
        !selectedDepartment || !formData.password || !formData.confirmPassword) {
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
      // Create user with Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(
        auth, 
        formData.email, 
        formData.password
      );

      // Prepare user data for Firestore
      const userData = {
        uid: userCredential.user.uid,
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        department: selectedDepartment,
        bio: formData.bio || "",
        skills: formData.skills,
        projects: formData.projects,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      // Store in Firestore
      const userRef = doc(collection(db, "users"), userCredential.user.uid);
      await setDoc(userRef, userData);

      // Store in AsyncStorage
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
          <TextInput
            style={styles.input}
            placeholder="John"
            value={formData.firstName}
            onChangeText={(text) => handleInputChange("firstName", text)}
            editable={!isLoading}
          />
        </View>
        <View style={styles.nameField}>
          <Text style={styles.label}>Last Name*</Text>
          <TextInput
            style={styles.input}
            placeholder="Doe"
            value={formData.lastName}
            onChangeText={(text) => handleInputChange("lastName", text)}
            editable={!isLoading}
          />
        </View>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Institutional Email*</Text>
        <TextInput
          style={styles.input}
          placeholder="student@iitp.ac.in"
          value={formData.email}
          onChangeText={(text) => handleInputChange("email", text)}
          keyboardType="email-address"
          autoCapitalize="none"
          editable={!isLoading}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Roll Number*</Text>
        <TextInput
          style={styles.input}
          placeholder="2403mc69"
          value={formData.rollNumber}
          onChangeText={(text) => handleInputChange("rollNumber", text)}
          autoCapitalize="none"
          editable={!isLoading}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Department*</Text>
        <TouchableOpacity 
          style={styles.departmentSelector}
          onPress={() => setShowDepartmentModal(true)}
          disabled={isLoading}
        >
          <Text style={[
            styles.departmentText, 
            !selectedDepartment && styles.departmentPlaceholder
          ]}>
            {selectedDepartment || "Select your department"}
          </Text>
          <Text style={styles.selectArrow}>▼</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Password*</Text>
        <TextInput
          style={styles.input}
          placeholder="Enter your password"
          value={formData.password}
          onChangeText={(text) => handleInputChange("password", text)}
          secureTextEntry
          editable={!isLoading}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Confirm Password*</Text>
        <TextInput
          style={styles.input}
          placeholder="Confirm your password"
          value={formData.confirmPassword}
          onChangeText={(text) => handleInputChange("confirmPassword", text)}
          secureTextEntry
          editable={!isLoading}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Bio (Optional)</Text>
        <TextInput
          style={[styles.input, { height: 80 }]}
          placeholder="Tell us about yourself..."
          value={formData.bio}
          onChangeText={(text) => handleInputChange("bio", text)}
          multiline
          editable={!isLoading}
        />
      </View>

      <TouchableOpacity 
        style={styles.nextButton}
        onPress={() => setActiveSection("skills")}
      >
        <Text style={styles.nextButtonText}>Next: Add Skills</Text>
      </TouchableOpacity>
    </>
  );

  const renderSkillsSection = () => (
    <>
      <Text style={styles.sectionHeaderText}>Add Your Skills (Optional)</Text>
      
      <View style={styles.skillsContainer}>
        {formData.skills.map((skill, index) => (
          <View key={index} style={styles.skillItem}>
            <Text style={styles.skillText}>{skill}</Text>
            <TouchableOpacity 
              style={styles.removeSkillButton}
              onPress={() => removeSkill(skill)}
            >
              <Text style={styles.removeSkillText}>×</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      <View style={styles.addSkillContainer}>
        <TextInput
          style={styles.skillInput}
          placeholder="Add a skill"
          value={newSkill}
          onChangeText={setNewSkill}
          onSubmitEditing={addSkill}
        />
        <TouchableOpacity 
          style={styles.addSkillButton}
          onPress={addSkill}
        >
          <Text style={styles.addSkillButtonText}>Add</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.navigationButtons}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => setActiveSection("basic")}
        >
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.nextButton}
          onPress={() => setActiveSection("projects")}
        >
          <Text style={styles.nextButtonText}>Next: Add Projects</Text>
        </TouchableOpacity>
      </View>
    </>
  );

  const renderProjectsSection = () => (
    <>
      <Text style={styles.sectionHeaderText}>Add Your Projects (Optional)</Text>
      
      {formData.projects.map((project, index) => (
        <View key={index} style={styles.projectItem}>
          <Text style={styles.projectName}>{project.name}</Text>
          {project.description && (
            <Text style={styles.projectDescription}>{project.description}</Text>
          )}
          <TouchableOpacity 
            style={styles.removeProjectButton}
            onPress={() => removeProject(index)}
          >
            <Text style={styles.removeProjectText}>Remove</Text>
          </TouchableOpacity>
        </View>
      ))}

      <View style={styles.field}>
        <Text style={styles.label}>Project Name</Text>
        <TextInput
          style={styles.input}
          placeholder="Project title"
          value={newProject.name}
          onChangeText={(text) => handleProjectChange("name", text)}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Description (Optional)</Text>
        <TextInput
          style={[styles.input, { height: 80 }]}
          placeholder="Project description"
          value={newProject.description}
          onChangeText={(text) => handleProjectChange("description", text)}
          multiline
        />
      </View>

      <TouchableOpacity 
        style={styles.addProjectButton}
        onPress={addProject}
      >
        <Text style={styles.addProjectButtonText}>Add Project</Text>
      </TouchableOpacity>

      <View style={styles.navigationButtons}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => setActiveSection("skills")}
        >
          <Text style={styles.backButtonText}>Back</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.signupButton}
          onPress={handleSignup}
          disabled={isLoading}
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

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.iconContainer}>
              <Text style={styles.icon}>🎓</Text>
            </View>
            <Text style={styles.title}>Join Our Community</Text>
            <Text style={styles.subtitle}>Create your institutional account</Text>
            
            {/* Progress indicator */}
            <View style={styles.progressBar}>
              <View style={[
                styles.progressStep, 
                activeSection === "basic" && styles.activeStep
              ]}>
                <Text style={styles.progressText}>1</Text>
              </View>
              <View style={styles.progressLine} />
              <View style={[
                styles.progressStep, 
                activeSection === "skills" && styles.activeStep
              ]}>
                <Text style={styles.progressText}>2</Text>
              </View>
              <View style={styles.progressLine} />
              <View style={[
                styles.progressStep, 
                activeSection === "projects" && styles.activeStep
              ]}>
                <Text style={styles.progressText}>3</Text>
              </View>
            </View>
          </View>

          {/* Form Sections */}
          <View style={styles.form}>
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            
            {activeSection === "basic" && renderBasicInfoSection()}
            {activeSection === "skills" && renderSkillsSection()}
            {activeSection === "projects" && renderProjectsSection()}
          </View>

          {/* Footer */}
          {activeSection === "basic" && (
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
          )}
        </View>
      </ScrollView>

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
                <Text style={styles.closeButtonText}>✕</Text>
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
                    <Text style={styles.checkmark}>✓</Text>
                  )}
                </TouchableOpacity>
              )}
              showsVerticalScrollIndicator={false}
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
    backgroundColor: "#f0f4ff",
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 16,
  },
  card: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  header: {
    alignItems: "center",
    marginBottom: 24,
  },
  iconContainer: {
    backgroundColor: "white",
    padding: 12,
    borderRadius: 50,
    marginBottom: 16,
  },
  icon: {
    fontSize: 36,
  },
  title: {
    fontSize: 24,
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
    justifyContent: "center",
    marginTop: 20,
    marginBottom: 10,
  },
  progressStep: {
    width: 30,
    height: 30,
    borderRadius: 15,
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
    shadowRadius:12,
  },
  activeProgressText: {
    color: "white",
  },
  progressLine: {
    width: 40,
    height: 2,
    backgroundColor: "#e5e7eb",
  },
  form: {
    marginBottom: 24,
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
    fontWeight: "500",
    color: "#374151",
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: "white",
  },
  departmentSelector: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    padding: 12,
    backgroundColor: "white",
    minHeight: 48,
  },
  departmentText: {
    fontSize: 16,
    color: "#374151",
    flex: 1,
  },
  departmentPlaceholder: {
    color: "#9ca3af",
  },
  selectArrow: {
    fontSize: 16,
    color: "#6b7280",
    marginLeft: 8,
  },
  signupButton: {
    backgroundColor: "#2563eb",
    borderRadius: 8,
    padding: 16,
    alignItems: "center",
    marginTop: 8,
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
  },
  footerText: {
    fontSize: 14,
    color: "#6b7280",
    textAlign: "center",
  },
  linkText: {
    color: "#2563eb",
    fontWeight: "500",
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
  closeButtonText: {
    fontSize: 20,
    color: "#6b7280",
    fontWeight: "300",
  },
  departmentItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  selectedDepartmentItem: {
    backgroundColor: "#eff6ff",
    borderBottomColor: "#dbeafe",
  },
  departmentItemText: {
    fontSize: 16,
    color: "#374151",
  },
  selectedDepartmentItemText: {
    color: "#2563eb",
    fontWeight: "500",
  },
  checkmark: {
    fontSize: 18,
    color: "#2563eb",
    fontWeight: "bold",
  },
  // Skills Section
  sectionHeaderText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1f2937",
    marginBottom: 16,
  },
  skillsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 16,
  },
  skillItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#e0e7ff",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginRight: 8,
    marginBottom: 8,
  },
  skillText: {
    color: "#3730a3",
    fontWeight: "500",
  },
  removeSkillButton: {
    marginLeft: 6,
  },
  removeSkillText: {
    color: "#dc2626",
    fontWeight: "bold",
  },
  addSkillContainer: {
    flexDirection: "row",
    marginBottom: 16,
  },
  skillInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: "white",
    marginRight: 8,
  },
  addSkillButton: {
    backgroundColor: "#2563eb",
    borderRadius: 8,
    padding: 12,
    justifyContent: "center",
  },
  addSkillButtonText: {
    color: "white",
    fontWeight: "600",
  },
  // Projects Section
  projectItem: {
    backgroundColor: "#f9fafb",
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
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
    alignSelf: "flex-end",
    marginTop: 8,
  },
  removeProjectText: {
    color: "#dc2626",
    fontSize: 14,
  },
  addProjectButton: {
    backgroundColor: "#2563eb",
    borderRadius: 8,
    padding: 12,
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
  },
  backButton: {
    borderWidth: 1,
    borderColor: "#2563eb",
    borderRadius: 8,
    padding: 16,
    alignItems: "center",
    flex: 1,
    marginRight: 8,
  },
  backButtonText: {
    color: "#2563eb",
    fontWeight: "600",
  },
  nextButton: {
    backgroundColor: "#2563eb",
    borderRadius: 8,
    padding: 16,
    alignItems: "center",
    flex: 1,
  },
  nextButtonText: {
    color: "white",
    fontWeight: "600",
  },
});