import React from 'react';
import {
    View,
    Text,
    StyleSheet,
    Modal,
    TouchableOpacity,
    ScrollView,
    FlatList,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { TaskTemplate } from '../../types';
import { COLORS } from '../../theme';
import {
    CATEGORY_MAP,
    CATEGORIES,
    CustomTaskFormData,
    CustomQuestFormView,
} from './CustomQuestFormView';

export { CATEGORY_MAP, CATEGORIES };
export type { CustomTaskFormData };

interface QuestPickerModalProps {
    visible: boolean;
    pickerTab: 'system' | 'custom';
    filterCat: string | null;
    filteredTemplates: TaskTemplate[];
    customForm: CustomTaskFormData;
    pickedHour: number;
    pickedMinute: number;
    onChangeTab: (tab: 'system' | 'custom') => void;
    onChangeFilterCat: (cat: string | null) => void;
    onSelectTemplate: (template: TaskTemplate) => void;
    onChangeCustomForm: (form: CustomTaskFormData) => void;
    onOpenTimePicker: () => void;
    onSubmitCustom: () => void;
    onClose: () => void;
}

export const QuestPickerModal: React.FC<QuestPickerModalProps> = ({
    visible,
    pickerTab,
    filterCat,
    filteredTemplates,
    customForm,
    pickedHour,
    pickedMinute,
    onChangeTab,
    onChangeFilterCat,
    onSelectTemplate,
    onChangeCustomForm,
    onOpenTimePicker,
    onSubmitCustom,
    onClose,
}) => {
    return (
        <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
            <View style={styles.modalOverlay}>
                <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />
                <View style={styles.modalSheet}>
                    <View style={styles.handleWrap}>
                        <View style={styles.handle} />
                    </View>

                    <View style={styles.modalHeader}>
                        <Text style={styles.modalTitle}>Thêm Quest</Text>
                        <TouchableOpacity onPress={onClose}>
                            <MaterialIcons name="close" size={24} color={COLORS.clayText} />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.tabRow}>
                        <TouchableOpacity
                            style={[styles.tab, pickerTab === 'system' && styles.tabActive]}
                            onPress={() => onChangeTab('system')}
                        >
                            <Text style={[styles.tabText, pickerTab === 'system' && styles.tabTextActive]}>
                                📋 Có sẵn
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.tab, pickerTab === 'custom' && styles.tabActive]}
                            onPress={() => onChangeTab('custom')}
                        >
                            <Text style={[styles.tabText, pickerTab === 'custom' && styles.tabTextActive]}>
                                ✏️ Tự tạo
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {pickerTab === 'system' && (
                        <View style={{ flex: 1 }}>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
                                <TouchableOpacity
                                    style={[styles.filterChip, !filterCat && styles.filterChipActive]}
                                    onPress={() => onChangeFilterCat(null)}
                                >
                                    <Text style={[styles.filterText, !filterCat && styles.filterTextActive]}>
                                        Tất cả
                                    </Text>
                                </TouchableOpacity>
                                {CATEGORIES.map(([key, val]) => (
                                    <TouchableOpacity
                                        key={key}
                                        style={[styles.filterChip, filterCat === key && styles.filterChipActive]}
                                        onPress={() => onChangeFilterCat(key)}
                                    >
                                        <Text
                                            style={[
                                                styles.filterText,
                                                filterCat === key && styles.filterTextActive,
                                            ]}
                                        >
                                            {val.label}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>

                            <FlatList
                                data={filteredTemplates}
                                keyExtractor={(item) => item._id}
                                contentContainerStyle={{ paddingBottom: 20 }}
                                renderItem={({ item }) => {
                                    const cat = CATEGORY_MAP[item.category] || CATEGORY_MAP.other;
                                    return (
                                        <TouchableOpacity
                                            style={styles.templateItem}
                                            onPress={() => onSelectTemplate(item)}
                                        >
                                            <View style={[styles.templateIcon, { backgroundColor: cat.bg }]}>
                                                <MaterialIcons name={cat.icon} size={20} color="#FFF" />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.templateTitle}>{item.title}</Text>
                                                <Text style={styles.templateMeta}>
                                                    +{item.pointsReward} XP • {item.estimatedMinutes || '~'} phút
                                                </Text>
                                            </View>
                                            <MaterialIcons
                                                name="add-circle-outline"
                                                size={20}
                                                color="rgba(93,64,55,0.3)"
                                            />
                                        </TouchableOpacity>
                                    );
                                }}
                                ListEmptyComponent={
                                    <Text style={styles.emptyText}>Không có nhiệm vụ nào trong thể loại này.</Text>
                                }
                            />
                        </View>
                    )}

                    {pickerTab === 'custom' && (
                        <CustomQuestFormView
                            customForm={customForm}
                            pickedHour={pickedHour}
                            pickedMinute={pickedMinute}
                            onChangeCustomForm={onChangeCustomForm}
                            onOpenTimePicker={onOpenTimePicker}
                            onSubmitCustom={onSubmitCustom}
                        />
                    )}
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalSheet: {
        backgroundColor: COLORS.warmBg,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        paddingTop: 12,
        paddingHorizontal: 20,
        height: '80%',
    },
    handleWrap: { alignItems: 'center', marginBottom: 8 },
    handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: 'rgba(93,64,55,0.15)' },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    modalTitle: { fontSize: 20, fontWeight: 'bold', color: COLORS.clayText },
    tabRow: {
        flexDirection: 'row',
        backgroundColor: 'rgba(93,64,55,0.06)',
        borderRadius: 14,
        padding: 4,
        marginBottom: 16,
    },
    tab: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
    tabActive: { backgroundColor: '#FFF' },
    tabText: { fontSize: 14, fontWeight: '600', color: 'rgba(93,64,55,0.5)' },
    tabTextActive: { color: COLORS.clayText, fontWeight: 'bold' },
    filterRow: { flexGrow: 0, marginBottom: 12 },
    filterChip: {
        paddingHorizontal: 14,
        paddingVertical: 6,
        borderRadius: 20,
        backgroundColor: 'rgba(93,64,55,0.06)',
        marginRight: 8,
    },
    filterChipActive: { backgroundColor: COLORS.clayAccent1 },
    filterText: { fontSize: 12, fontWeight: '600', color: 'rgba(93,64,55,0.6)' },
    filterTextActive: { color: '#FFF' },
    templateItem: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        backgroundColor: COLORS.clayCard,
        borderRadius: 16,
        marginBottom: 8,
    },
    templateIcon: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    templateTitle: { fontSize: 14, fontWeight: 'bold', color: COLORS.clayText },
    templateMeta: { fontSize: 12, color: 'rgba(93,64,55,0.5)', marginTop: 2 },
    emptyText: { textAlign: 'center', color: 'rgba(93,64,55,0.4)', marginTop: 32 },
});
