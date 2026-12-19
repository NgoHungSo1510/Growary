import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    ScrollView,
    StatusBar,
    ActivityIndicator,
    Alert,
} from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';
import { useNavigation, NavigationProp } from '@react-navigation/native';
import { COLORS, SHADOWS } from '../theme';
import { useAuth } from '../context/AuthContext';
import { useQuiz } from '../hooks';
import ClayHeader from '../components/ClayHeader';
import {
    QuizQuestionCard,
    QuizStreakBadge,
    QuizLobbyView,
    QuizResultView,
    QuizLeaderboardModal,
} from '../components/quiz';
import type { RootStackParamList } from '../navigation/AppNavigator';

/**
 * QuizEventScreen orchestrating the minigame views through useQuiz hook with standard Growary ClayHeader.
 */
export default function QuizEventScreen(): React.JSX.Element {
    const navigation = useNavigation<NavigationProp<RootStackParamList>>();
    const { user, refreshUser } = useAuth();
    const refreshUserRef = useRef(refreshUser);
    refreshUserRef.current = refreshUser;
    const [showLeaderboard, setShowLeaderboard] = useState<boolean>(false);

    const {
        phase,
        status,
        inactiveMessage,
        session,
        currentIndex,
        timeLeft,
        countdown,
        selectedIndex,
        lastAnswer,
        streakCount,
        result,
        leaderboard,
        leaderboardLoading,
        isBusy,
        start,
        answer,
        backToLobby,
        loadLeaderboard,
    } = useQuiz();

    // Refresh ClayHeader coins/XP/tickets when an attempt completes
    useEffect(() => {
        if (phase === 'result') {
            void refreshUserRef.current();
        }
    }, [phase]);

    // Intercept back navigation during active question/countdown phases
    useEffect(() => {
        const unsubscribe = navigation.addListener('beforeRemove', (e) => {
            if (
                phase !== 'countdown' &&
                phase !== 'question' &&
                phase !== 'answer_reveal'
            ) {
                return;
            }

            e.preventDefault();
            Alert.alert(
                'Tạm dừng thử thách?',
                'Lượt chơi sẽ được giữ lại. Bạn có thể quay lại tiếp tục trước khi hết hạn.',
                [
                    { text: 'Ở lại chơi tiếp', style: 'cancel' },
                    {
                        text: 'Rời đi',
                        style: 'destructive',
                        onPress: () => navigation.dispatch(e.data.action),
                    },
                ]
            );
        });

        return unsubscribe;
    }, [navigation, phase]);

    const handleOpenLeaderboard = useCallback(() => {
        setShowLeaderboard(true);
        void loadLeaderboard();
    }, [loadLeaderboard]);

    const handleCloseLeaderboard = useCallback(() => {
        setShowLeaderboard(false);
    }, []);

    const isGaming = phase === 'question' || phase === 'answer_reveal';
    const headerTitle =
        isGaming && session?.topic?.name ? session.topic.name : 'Tri Thức Đấu Trí';

    return (
        <View style={styles.container}>
            <StatusBar barStyle="dark-content" backgroundColor={COLORS.warmBg} />
            <ClayHeader user={user} />

            {/* Sub-header Navigation Row */}
            <View style={styles.subHeader}>
                <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => navigation.goBack()}
                    style={styles.iconButton}
                    accessibilityLabel="Quay lại"
                >
                    <MaterialIcons name="arrow-back-ios" size={18} color={COLORS.clayText} />
                </TouchableOpacity>

                <Text style={styles.subHeaderTitle} numberOfLines={1}>
                    {headerTitle}
                </Text>

                <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={handleOpenLeaderboard}
                    style={styles.iconButton}
                    accessibilityLabel="Mở bảng xếp hạng"
                >
                    <MaterialIcons name="leaderboard" size={22} color={COLORS.clayAccent2} />
                </TouchableOpacity>
            </View>

            {/* Content View Switcher */}
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {phase === 'loading' && (
                    <View style={styles.centerContainer}>
                        <ActivityIndicator size="large" color={COLORS.quizPrimary} />
                        <Text style={styles.loadingText}>Đang tải dữ liệu sự kiện...</Text>
                    </View>
                )}

                {phase === 'lobby' && status && (
                    <QuizLobbyView
                        status={status}
                        inactiveMessage={inactiveMessage}
                        leaderboard={leaderboard}
                        leaderboardLoading={leaderboardLoading}
                        isBusy={isBusy}
                        onStart={start}
                        onOpenLeaderboard={handleOpenLeaderboard}
                    />
                )}

                {phase === 'countdown' && (
                    <View style={styles.countdownContainer}>
                        <View style={styles.countdownCircle}>
                            <Text style={styles.countdownNumber}>{countdown}</Text>
                        </View>
                        <Text style={styles.countdownTitle}>SẴN SÀNG!</Text>
                        <Text style={styles.countdownSubtitle}>
                            Trả lời nhanh và chính xác để nhận thưởng tối đa!
                        </Text>
                    </View>
                )}

                {isGaming && session && session.questions[currentIndex] && (
                    <View style={styles.gamingContainer}>
                        <QuizStreakBadge streak={streakCount} />
                        <QuizQuestionCard
                            question={session.questions[currentIndex]}
                            index={currentIndex}
                            total={session.questions.length}
                            secondsLeft={timeLeft}
                            totalSeconds={session.questionTimeSec || 30}
                            selectedIndex={selectedIndex}
                            correctIndex={lastAnswer?.correctIndex ?? null}
                            explanation={lastAnswer?.explanation}
                            locked={phase === 'answer_reveal'}
                            onSelect={answer}
                        />
                    </View>
                )}

                {phase === 'result' && result && (
                    <QuizResultView
                        result={result}
                        attemptsLeft={status?.attemptsLeft ?? 0}
                        onPlayAgain={start}
                        onExit={backToLobby}
                    />
                )}
            </ScrollView>

            {/* Leaderboard Modal */}
            <QuizLeaderboardModal
                visible={showLeaderboard}
                data={leaderboard}
                weeklyRewards={status?.event?.weeklyRewards}
                onClose={handleCloseLeaderboard}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.warmBg },
    subHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingBottom: 8,
    },
    subHeaderTitle: {
        fontSize: 18,
        fontWeight: '900',
        color: COLORS.clayText,
        textAlign: 'center',
        flex: 1,
        marginHorizontal: 8,
    },
    iconButton: {
        width: 40,
        height: 40,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 14,
        backgroundColor: COLORS.clayCard,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.55)',
        ...SHADOWS.clayLight,
    },
    scrollContent: { flexGrow: 1, paddingBottom: 24 },
    centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 80 },
    loadingText: { marginTop: 16, fontSize: 15, fontWeight: '600', color: 'rgba(93, 64, 55, 0.7)' },
    countdownContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: 80, paddingHorizontal: 20 },
    countdownCircle: {
        width: 120,
        height: 120,
        borderRadius: 60,
        backgroundColor: COLORS.quizPrimary,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 24,
        ...SHADOWS.clay,
    },
    countdownNumber: { fontSize: 64, fontWeight: '900', color: '#FFFFFF' },
    countdownTitle: { fontSize: 26, fontWeight: '900', color: COLORS.clayText, marginBottom: 8, letterSpacing: 1 },
    countdownSubtitle: { fontSize: 15, color: 'rgba(93, 64, 55, 0.7)', textAlign: 'center', lineHeight: 22 },
    gamingContainer: { paddingVertical: 8 },
});
