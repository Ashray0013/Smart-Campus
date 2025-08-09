import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const StatCard = ({ icon, value, label, onPress }) => {
    return (
        <TouchableOpacity onPress={onPress} activeOpacity={onPress ? 0.7 : 1}>
            <View style={{ alignItems: 'center', minWidth: 80 }}>
                <View style={{ 
                    backgroundColor: '#e0e7ff',
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    alignItems: 'center',
                    justifyContent: 'center',
                    marginBottom: 4
                }}>
                    <Ionicons name={icon} size={20} color="#6366f1" />
                </View>
                <Text style={{ fontSize: 16, fontWeight: 'bold', color: '#1e293b' }}>{value}</Text>
                <Text style={{ fontSize: 12, color: '#64748b' }}>{label}</Text>
            </View>
        </TouchableOpacity>
    );
};

export default StatCard;