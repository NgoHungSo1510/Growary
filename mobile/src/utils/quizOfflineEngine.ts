import {
    OfflineQuizPackResponse,
    OfflineQuizTopicBundle,
    OfflineQuizQuestionItem,
    OfflineQuizAttemptSyncPayload,
    QuizSessionDTO,
    QuizQuestionPublic,
    QuizAnswerResult,
    QuizCompleteResult,
    QuizStreakRewardConfigDTO,
} from '../../../shared/types/quiz';
import { enqueueOfflineAction } from '../services/offlineSyncService';
import { applyOfflineCurrencyDelta } from '../services/offlineEconomyEngine';

const SHA256_K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function rotr(n: number, x: number): number {
    return (x >>> n) | (x << (32 - n));
}

function toUtf8Bytes(input: string): number[] {
    const bytes: number[] = [];
    for (let i = 0; i < input.length; i++) {
        let code = input.charCodeAt(i);
        if (code < 0x80) {
            bytes.push(code);
        } else if (code < 0x800) {
            bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
        } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < input.length) {
            const next = input.charCodeAt(++i);
            const cp = ((code - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
            bytes.push(
                0xf0 | (cp >> 18),
                0x80 | ((cp >> 12) & 0x3f),
                0x80 | ((cp >> 6) & 0x3f),
                0x80 | (cp & 0x3f)
            );
        } else {
            bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
        }
    }
    return bytes;
}

/**
 * Computes standard FIPS 180-4 SHA-256 hex digest in pure TypeScript (zero dependencies, Hermes-safe).
 * @param input - Input UTF-8 string to hash
 * @returns 64-char lowercase hex digest matching Node.js crypto.createHash('sha256')
 */
export function sha256Hex(input: string): string {
    const bytes = toUtf8Bytes(input);
    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);

    const highBits = Math.floor(bitLen / 0x100000000);
    const lowBits = bitLen >>> 0;
    bytes.push(
        (highBits >>> 24) & 0xff, (highBits >>> 16) & 0xff, (highBits >>> 8) & 0xff, highBits & 0xff,
        (lowBits >>> 24) & 0xff, (lowBits >>> 16) & 0xff, (lowBits >>> 8) & 0xff, lowBits & 0xff
    );

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Array<number>(64);

    for (let offset = 0; offset < bytes.length; offset += 64) {
        for (let i = 0; i < 16; i++) {
            const j = offset + i * 4;
            w[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
        }
        for (let i = 16; i < 64; i++) {
            const s0 = rotr(7, w[i - 15]) ^ rotr(18, w[i - 15]) ^ (w[i - 15] >>> 3);
            const s1 = rotr(17, w[i - 2]) ^ rotr(19, w[i - 2]) ^ (w[i - 2] >>> 10);
            w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
        }

        let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
        for (let i = 0; i < 64; i++) {
            const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
            const ch = (e & f) ^ (~e & g);
            const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
            const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
            const maj = (a & b) ^ (a & c) ^ (b & c);
            const temp2 = (S0 + maj) >>> 0;
            h = g; g = f; f = e; e = (d + temp1) >>> 0;
            d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
        }

        h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
        h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    return [h0, h1, h2, h3, h4, h5, h6, h7]
        .map((v) => v.toString(16).padStart(8, '0'))
        .join('');
}

/**
 * Initializes an offline Quiz session from local cached pack.
 */
export function initOfflineQuizSession(
    cachedPack: OfflineQuizPackResponse,
    topicId?: string
): {
    session: QuizSessionDTO;
    packBundle: OfflineQuizTopicBundle;
    streakRewardConfig?: QuizStreakRewardConfigDTO;
} {
    if (!cachedPack.bundles || cachedPack.bundles.length === 0) {
        throw new Error('Chưa có gói câu hỏi offline. Vui lòng kết nối mạng để tải về.');
    }

    const bundle = topicId
        ? cachedPack.bundles.find((b) => b.topic._id === topicId) || cachedPack.bundles[0]
        : cachedPack.bundles[Math.floor(Math.random() * cachedPack.bundles.length)];

    const publicQuestions: QuizQuestionPublic[] = bundle.questions.map((q) => ({
        _id: q._id,
        question: q.content,
        options: [...q.options],
        difficulty: 'medium',
    }));

    const session: QuizSessionDTO = {
        attemptId: `offline_att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        topic: bundle.topic,
        questions: publicQuestions,
        currentIndex: 0,
        streakCount: 0,
        questionTimeSec: cachedPack.questionTimeSec || 30,
        resumed: false,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
    };

    return {
        session,
        packBundle: bundle,
        ...(cachedPack.streakRewardConfig ? { streakRewardConfig: cachedPack.streakRewardConfig } : {}),
    };
}

/**
 * Verifies an answer against offline SHA-256 hashed answer and computes reward points.
 * Uses Admin-configured `streakRewardConfig` when available, preserving legacy fallback when absent.
 */
export async function verifyOfflineAnswer(
    question: OfflineQuizQuestionItem,
    selectedIndex: number,
    timeSpent: number,
    currentStreak: number,
    streakRewardConfig?: QuizStreakRewardConfigDTO
): Promise<{ answerResult: QuizAnswerResult; updatedStreak: number }> {
    let isCorrect = false;
    let correctIdx = -1;

    for (let optIdx = 0; optIdx < question.options.length; optIdx++) {
        const expectedHash = sha256Hex(`${question._id}:${optIdx}:growary_v265`);
        if (expectedHash === question.answerHash) {
            correctIdx = optIdx;
            if (selectedIndex === optIdx) {
                isCorrect = true;
            }
            break;
        }
    }

    const updatedStreak = isCorrect ? currentStreak + 1 : 0;
    let speedBonusCoins = 0;
    let streakBonusCoins = 0;

    if (isCorrect) {
        if (streakRewardConfig) {
            speedBonusCoins = timeSpent <= 10 ? streakRewardConfig.speedBonusCoins : 0;
            if (streakRewardConfig.enabled) {
                const hit = streakRewardConfig.milestones.find((m) => m.streak === updatedStreak);
                streakBonusCoins = hit ? hit.bonusCoins : 0;
            }
        } else {
            speedBonusCoins = timeSpent <= 5 ? 5 : timeSpent <= 10 ? 2 : 0;
            streakBonusCoins = updatedStreak >= 5 ? 10 : updatedStreak >= 3 ? 5 : 0;
        }
    }

    return {
        answerResult: {
            isCorrect,
            correctIndex: correctIdx >= 0 ? correctIdx : 0,
            isTimeout: selectedIndex === -1,
            streakCount: updatedStreak,
            speedBonusCoins,
            streakBonusCoins,
            alreadyAnswered: false,
        },
        updatedStreak,
    };
}

/**
 * Finalizes offline quiz attempt, grants local coins/xp using event rewardPerCorrect and optional streakRewardConfig,
 * and queues batch action.
 */
export async function completeOfflineQuizAttempt(params: {
    eventId: string;
    topicId: string;
    answers: OfflineQuizAttemptSyncPayload['answers'];
    packBundle: OfflineQuizTopicBundle;
    startedAt: string;
    rewardPerCorrect?: number;
    userId?: string;
    streakRewardConfig?: QuizStreakRewardConfigDTO;
}): Promise<QuizCompleteResult> {
    const {
        eventId,
        topicId,
        answers,
        packBundle,
        startedAt,
        rewardPerCorrect = 50,
        userId,
        streakRewardConfig,
    } = params;

    let totalCorrect = 0;
    let baseCoins = 0;
    let speedBonusCoins = 0;
    let streakBonusCoins = 0;
    let currentStreak = 0;
    let maxStreak = 0;
    let speedAnswerCount = 0;

    for (const ans of answers) {
        const q = packBundle.questions.find((item) => item._id === ans.questionId);
        if (!q) continue;

        const check = await verifyOfflineAnswer(
            q,
            ans.selectedIndex,
            ans.timeSpent,
            currentStreak,
            streakRewardConfig
        );
        currentStreak = check.updatedStreak;
        if (currentStreak > maxStreak) maxStreak = currentStreak;

        if (check.answerResult.isCorrect) {
            totalCorrect++;
            baseCoins += rewardPerCorrect;
            speedBonusCoins += check.answerResult.speedBonusCoins;
            streakBonusCoins += check.answerResult.streakBonusCoins;
            if (check.answerResult.speedBonusCoins > 0) speedAnswerCount++;
        }
    }

    const totalQuestions = answers.length;
    const coinsEarned = baseCoins + speedBonusCoins + streakBonusCoins;
    const isPerfect = totalCorrect === totalQuestions && totalQuestions > 0;
    const xpEarned = streakRewardConfig
        ? totalCorrect * 10 + (isPerfect ? streakRewardConfig.perfectXpBonus : 0)
        : totalCorrect * 20;
    const perfectTickets = isPerfect ? (streakRewardConfig ? streakRewardConfig.perfectTickets : 1) : 0;
    const perfectBonus =
        perfectTickets > 0
            ? { tickets: perfectTickets, message: `HOÀN HẢO! Nhận thêm ${perfectTickets} Vé Gacha!` }
            : null;

    await applyOfflineCurrencyDelta({
        coinsDelta: coinsEarned,
        xpDelta: xpEarned,
        ticketsDelta: perfectTickets,
    });

    await enqueueOfflineAction({
        type: 'QUIZ_OFFLINE_ATTEMPT',
        payload: {
            eventId,
            topicId,
            startedAt,
            completedAt: new Date().toISOString(),
            answers,
        },
        userId,
    });

    return {
        totalCorrect,
        totalQuestions,
        baseCoins,
        speedBonusCoins,
        streakBonusCoins,
        coinsEarned,
        xpEarned,
        maxStreak,
        speedAnswerCount,
        score: coinsEarned + xpEarned,
        perfectBonus,
        levelUps: [],
        endReason: 'finished',
        alreadyCompleted: false,
    };
}
