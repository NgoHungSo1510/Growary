import {
  QuizEventDTO,
  QuizEventStatus,
  QuizQuestionAdminDTO,
  QuizWeeklyAutoConfigDTO,
} from '@shared';

export const DEFAULT_WEEKLY_CONFIG: QuizWeeklyAutoConfigDTO = {
  autoRotateWeekly: false,
  defaultAttemptsPerDay: 3,
  defaultQuestionsPerAttempt: 5,
  defaultRewardPerCorrect: 50,
};

export const getQuizErrorMsg = (err: unknown, fallback: string): string =>
  err instanceof Error ? err.message : fallback;

/**
 * Builds confirmation dialog metadata for a quiz event lifecycle transition.
 */
export function getEventStatusActionMeta(
  ev: QuizEventDTO,
  nextStatus: QuizEventStatus
): { title: string; msg: string; btn: string; variant: 'primary' | 'danger' } {
  const labelMap: Record<QuizEventStatus, { title: string; msg: string; btn: string; variant: 'primary' | 'danger' }> = {
    paused: {
      title: 'Tạm dừng cuộc thi?',
      msg: `Tạm dừng "${ev.title}"? Người chơi sẽ tạm thời không thể vào lượt mới cho đến khi tiếp tục.`,
      btn: '⏸️ Tạm dừng',
      variant: 'primary',
    },
    active: {
      title: ev.status === 'paused' ? 'Tiếp tục cuộc thi?' : 'Mở cuộc thi ngay?',
      msg: `Kích hoạt "${ev.title}" thành Đang diễn ra?`,
      btn: '▶️ Kích hoạt',
      variant: 'primary',
    },
    completed: {
      title: 'Kết thúc cuộc thi?',
      msg: `Đánh dấu "${ev.title}" là Đã kết thúc? Hành động này đóng cuộc thi ngay lập tức.`,
      btn: '⏹️ Kết thúc',
      variant: 'danger',
    },
    upcoming: {
      title: 'Đưa về Sắp mở?',
      msg: `Chuyển "${ev.title}" về trạng thái Sắp mở?`,
      btn: 'Xác nhận',
      variant: 'primary',
    },
  };
  return labelMap[nextStatus];
}

/**
 * Validates and normalizes question form data before POST/PUT submission.
 */
export function buildValidatedQuestionPayload(
  qData: Partial<QuizQuestionAdminDTO>
): { payload?: Partial<QuizQuestionAdminDTO>; error?: string } {
  const validOptions =
    Array.isArray(qData?.options) &&
    qData.options.length === 4 &&
    qData.options.every((opt) => opt.trim().length > 0);
  if (!qData?.topic || !qData.question?.trim() || !validOptions || qData.correctIndex === undefined) {
    return { error: 'Nhập đủ chủ đề, câu hỏi, đúng 4 đáp án và đáp án đúng' };
  }

  const trimmedExplanation = qData.explanation?.trim() ?? '';
  if (trimmedExplanation.length > 0 && (trimmedExplanation.length < 5 || trimmedExplanation.length > 500)) {
    return { error: 'Giải thích đáp án phải để trống hoặc từ 5 đến 500 ký tự' };
  }

  const topicId = typeof qData.topic === 'string' ? qData.topic : qData.topic._id;
  return {
    payload: {
      ...qData,
      topic: topicId,
      grade: qData.grade ?? undefined,
      subject: qData.subject || undefined,
      explanation: trimmedExplanation || undefined,
    },
  };
}
