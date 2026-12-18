import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialIcons } from '@expo/vector-icons';
import { COLORS } from '../../theme';

export const CATEGORY_MAP: Record<
    string,
    { bg: string; icon: keyof typeof MaterialIcons.glyphMap; label: string }
> = {
    health: { bg: '#FDC3A1', icon: 'fitness-center', label: 'Sức khỏe' },
    study: { bg: '#FB9B8F', icon: 'school', label: 'Học tập' },
    work: { bg: '#F57799', icon: 'work', label: 'Công việc' },
    personal: { bg: '#FDC3A1', icon: 'person', label: 'Cá nhân' },
    household: { bg: '#FB9B8F', icon: 'home', label: 'Gia đình' },
    other: { bg: '#FDC3A1', icon: 'star', label: 'Khác' },
};

export const CATEGORIES = Object.entries(CATEGORY_MAP);

export interface CustomTaskFormData {
    title: string;
    description: string;
    category: string;
    estimatedMinutes: number;
}

export interface CustomQuestFormViewProps {
    customForm: CustomTaskFormData;
    pickedHour: number;
    pickedMinute: number;
    onChangeCustomForm: (form: CustomTaskFormData) => void;
    onOpenTimePicker: () => void;
    onSubmitCustom: () => void;
}

export const CustomQuestFormView: React.FC<CustomQuestFormViewProps> = React.memo(
    ({
        customForm,
        pickedHour,
        pickedMinute,
        onChangeCustomForm,
        onOpenTimePicker,
        onSubmitCustom,
    }) => {
        return (
            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.formGroup}>
                    <Text style={styles.formLabel}>Tên nhiệm vụ *</Text>
                    <TextInput
                        style={styles.formInput}
                        placeholder="VD: Học guitar 30 phút"
                        placeholderTextColor="rgba(93,64,55,0.3)"
                        value={customForm.title}
                        onChangeText={(v) => onChangeCustomForm({ ...customForm, title: v })}
                    />
                </View>

                <View style={styles.formGroup}>
                    <Text style={styles.formLabel}>Mô tả</Text>
                    <TextInput
                        style={[styles.formInput, { height: 72 }]}
                        placeholder="Mô tả chi tiết..."
                        placeholderTextColor="rgba(93,64,55,0.3)"
                        value={customForm.description}
                        onChangeText={(v) => onChangeCustomForm({ ...customForm, description: v })}
                        multiline
                    />
                </View>

                <View style={styles.formGroup}>
                    <Text style={styles.formLabel}>Thể loại</Text>
                    <View style={styles.catGrid}>
                        {CATEGORIES.map(([key, val]) => (
                            <TouchableOpacity
                                key={key}
                                style={[
                                    styles.catChip,
                                    customForm.category === key && {
                                        backgroundColor: val.bg,
                                        borderColor: val.bg,
                                    },
                                ]}
                                onPress={() => onChangeCustomForm({ ...customForm, category: key })}
                            >
                                <MaterialIcons
                                    name={val.icon}
                                    size={16}
                                    color={customForm.category === key ? '#FFF' : 'rgba(93,64,55,0.5)'}
                                />
                                <Text
                                    style={[
                                        styles.catChipText,
                                        customForm.category === key && { color: '#FFF' },
                                    ]}
                                >
                                    {val.label}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                <View style={styles.formGroup}>
                    <Text style={styles.formLabel}>Thời gian dự kiến</Text>
                    <View style={styles.minuteRow}>
                        {[10, 15, 30, 60, 120].map((m) => (
                            <TouchableOpacity
                                key={m}
                                style={[
                                    styles.minuteChip,
                                    customForm.estimatedMinutes === m && styles.minuteChipActive,
                                ]}
                                onPress={() => onChangeCustomForm({ ...customForm, estimatedMinutes: m })}
                            >
                                <Text
                                    style={[
                                        styles.minuteText,
                                        customForm.estimatedMinutes === m && { color: '#FFF' },
                                    ]}
                                >
                                    {m >= 60 ? `${m / 60}h` : `${m}p`}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                <View style={styles.formGroup}>
                    <Text style={styles.formLabel}>Giờ thực hiện</Text>
                    <TouchableOpacity style={styles.formInput} onPress={onOpenTimePicker}>
                        <Text style={styles.timeText}>
                            🕐 {String(pickedHour).padStart(2, '0')}:{String(pickedMinute).padStart(2, '0')}
                        </Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.customNote}>
                    <MaterialIcons name="info-outline" size={16} color="#B45309" />
                    <Text style={styles.customNoteText}>
                        Nhiệm vụ tự tạo cần admin duyệt. XP sẽ được tính sau khi duyệt.
                    </Text>
                </View>

                <TouchableOpacity
                    style={[styles.submitBtn, !customForm.title.trim() && { opacity: 0.5 }]}
                    disabled={!customForm.title.trim()}
                    onPress={onSubmitCustom}
                >
                    <LinearGradient colors={[COLORS.clayAccent2, '#EC4899']} style={styles.submitBtnInner}>
                        <Text style={styles.submitBtnText}>📨 Gửi duyệt</Text>
                    </LinearGradient>
                </TouchableOpacity>
            </ScrollView>
        );
    }
);

CustomQuestFormView.displayName = 'CustomQuestFormView';

const styles = StyleSheet.create({
    scrollContent: { paddingHorizontal: 4, paddingBottom: 40 },
    formGroup: { marginBottom: 16 },
    formLabel: { fontSize: 13, fontWeight: 'bold', color: COLORS.clayText, marginBottom: 6 },
    formInput: {
        backgroundColor: COLORS.clayCard,
        borderRadius: 14,
        paddingHorizontal: 16,
        paddingVertical: 12,
        fontSize: 14,
        color: COLORS.clayText,
    },
    timeText: { color: COLORS.clayText, fontWeight: '600', fontSize: 16 },
    catGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    catChip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
        backgroundColor: COLORS.clayCard,
        borderWidth: 1,
        borderColor: 'rgba(93,64,55,0.1)',
    },
    catChipText: { fontSize: 12, fontWeight: '600', color: COLORS.clayText },
    minuteRow: { flexDirection: 'row', gap: 8 },
    minuteChip: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: 10,
        borderRadius: 12,
        backgroundColor: COLORS.clayCard,
    },
    minuteChipActive: { backgroundColor: COLORS.clayAccent1 },
    minuteText: { fontSize: 13, fontWeight: 'bold', color: COLORS.clayText },
    customNote: {
        flexDirection: 'row',
        gap: 8,
        backgroundColor: '#FEF3C7',
        padding: 12,
        borderRadius: 14,
        marginBottom: 16,
    },
    customNoteText: { flex: 1, fontSize: 12, color: '#B45309', lineHeight: 16 },
    submitBtn: { borderRadius: 16, overflow: 'hidden' },
    submitBtnInner: { paddingVertical: 14, alignItems: 'center' },
    submitBtnText: { fontSize: 15, fontWeight: 'bold', color: '#FFF' },
});

