import { useState, useEffect, useCallback } from 'react';
import {
  QuizDifficulty,
  QuizEventDTO,
  QuizEventStatus,
  QuizTopicAdminDTO,
  QuizTopicDTO,
  QuizQuestionAdminDTO,
  QuizWeeklyAutoConfigDTO,
} from '@shared';
import { quizService, QuizEventStatsDTO } from '../services/quizService';
import { gachaAdminService, GachaMysteryBoxOption } from '../services/gachaAdminService';

export type QuizAdminTab = 'events' | 'topics' | 'questions' | 'stats';
export const QUESTIONS_PAGE_LIMIT = 25;

const DEFAULT_WEEKLY_CONFIG: QuizWeeklyAutoConfigDTO = {
  autoRotateWeekly: false,
  defaultAttemptsPerDay: 3,
  defaultQuestionsPerAttempt: 5,
  defaultRewardPerCorrect: 50,
};

export interface QuizConfirmState {
  title: string;
  message: string;
  confirmText: string;
  variant: 'primary' | 'danger';
  onConfirm: () => Promise<void>;
}

const getErrorMsg = (err: unknown, fallback: string): string =>
  err instanceof Error ? err.message : fallback;

/**
 * Custom hook encapsulating Quiz Management state, API calls, and confirmation workflows.
 *
 * @param activeTab Currently selected admin tab
 * @returns State slices and action handlers for QuizManagementPage
 */
export function useQuizAdmin(activeTab: QuizAdminTab) {
  const [events, setEvents] = useState<QuizEventDTO[]>([]);
  const [topics, setTopics] = useState<QuizTopicAdminDTO[]>([]);
  const [mysteryBoxes, setMysteryBoxes] = useState<GachaMysteryBoxOption[]>([]);
  const [weeklyConfig, setWeeklyConfig] = useState<QuizWeeklyAutoConfigDTO>(DEFAULT_WEEKLY_CONFIG);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [creatingWeekly, setCreatingWeekly] = useState(false);
  const [busyEventId, setBusyEventId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const [editEvent, setEditEvent] = useState<Partial<QuizEventDTO> | null>(null);
  const [showEventModal, setShowEventModal] = useState(false);
  const [editTopic, setEditTopic] = useState<Partial<QuizTopicDTO> | null>(null);
  const [showTopicModal, setShowTopicModal] = useState(false);

  const [questions, setQuestions] = useState<QuizQuestionAdminDTO[]>([]);
  const [filterTopicId, setFilterTopicId] = useState('');
  const [filterDifficulty, setFilterDifficulty] = useState<QuizDifficulty | ''>('');
  const [filterGrade, setFilterGrade] = useState<number | ''>('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [questionPage, setQuestionPage] = useState(1);
  const [questionTotal, setQuestionTotal] = useState(0);
  const [questionTotalPages, setQuestionTotalPages] = useState(1);
  const [loadingQuestions, setLoadingQuestions] = useState(false);
  const [editQuestion, setEditQuestion] = useState<Partial<QuizQuestionAdminDTO> | null>(null);
  const [showQuestionModal, setShowQuestionModal] = useState(false);

  const [stats, setStats] = useState<QuizEventStatsDTO | null>(null);
  const [statsEventId, setStatsEventId] = useState('');
  const [confirmState, setConfirmState] = useState<QuizConfirmState | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const fetchMeta = useCallback(async () => {
    try {
      setLoadingMeta(true);
      const [evRes, topRes, cfgRes, boxRes] = await Promise.all([
        quizService.getQuizEvents(),
        quizService.getQuizTopics(),
        quizService.getWeeklyConfig().catch(() => ({ config: DEFAULT_WEEKLY_CONFIG })),
        gachaAdminService.getMysteryBoxOptions().catch(() => ({ boxes: [] })),
      ]);
      setEvents(evRes.events);
      setTopics(topRes.topics);
      setWeeklyConfig(cfgRes.config);
      setMysteryBoxes(boxRes.boxes);
    } catch (err: unknown) {
      setNotice({ type: 'error', text: getErrorMsg(err, 'Lỗi tải dữ liệu') });
    } finally {
      setLoadingMeta(false);
    }
  }, []);

  const fetchQuestions = useCallback(async () => {
    try {
      setLoadingQuestions(true);
      const res = await quizService.getQuizQuestions({
        page: questionPage,
        limit: QUESTIONS_PAGE_LIMIT,
        topicId: filterTopicId || undefined,
        difficulty: filterDifficulty || undefined,
        grade: filterGrade,
        search: debouncedSearch || undefined,
      });
      setQuestions(res.questions);
      setQuestionTotal(res.total);
      setQuestionTotalPages(res.totalPages);
    } catch (err: unknown) {
      setNotice({ type: 'error', text: getErrorMsg(err, 'Lỗi tải danh sách câu hỏi') });
    } finally {
      setLoadingQuestions(false);
    }
  }, [questionPage, filterTopicId, filterDifficulty, filterGrade, debouncedSearch]);

  useEffect(() => {
    void fetchMeta();
  }, [fetchMeta]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (activeTab === 'questions') void fetchQuestions();
  }, [activeTab, fetchQuestions]);

  const openEventModal = (ev: Partial<QuizEventDTO> | null) => {
    setModalError(null);
    setEditEvent(ev);
    setShowEventModal(true);
  };

  const closeEventModal = () => {
    setModalError(null);
    setShowEventModal(false);
  };

  const openTopicModal = (topic: Partial<QuizTopicDTO> | null) => {
    setModalError(null);
    setEditTopic(topic);
    setShowTopicModal(true);
  };

  const closeTopicModal = () => {
    setModalError(null);
    setShowTopicModal(false);
  };

  const openQuestionModal = (question: Partial<QuizQuestionAdminDTO> | null) => {
    setModalError(null);
    setEditQuestion(question);
    setShowQuestionModal(true);
  };

  const closeQuestionModal = () => {
    setModalError(null);
    setShowQuestionModal(false);
  };

  const updateWeeklyConfig = async (next: QuizWeeklyAutoConfigDTO): Promise<boolean> => {
    try {
      setSavingConfig(true);
      const res = await quizService.updateWeeklyConfig(next);
      setWeeklyConfig(res.config);
      setNotice({ type: 'success', text: 'Đã cập nhật cấu hình cuộc thi Quiz tuần.' });
      return true;
    } catch (err: unknown) {
      setNotice({ type: 'error', text: getErrorMsg(err, 'Lỗi cập nhật cấu hình tuần') });
      return false;
    } finally {
      setSavingConfig(false);
    }
  };

  const createWeeklyEvent = async () => {
    try {
      setCreatingWeekly(true);
      const res = await quizService.createWeeklyEvent();
      setNotice({ type: 'success', text: `Đã tạo cuộc thi tuần: "${res.event.title}"` });
      await fetchMeta();
    } catch (err: unknown) {
      setNotice({ type: 'error', text: getErrorMsg(err, 'Không thể tạo cuộc thi tuần') });
    } finally {
      setCreatingWeekly(false);
    }
  };

  const saveEvent = async (eventData: Partial<QuizEventDTO>) => {
    setModalError(null);
    if (!eventData?.title?.trim() || !eventData.startTime || !eventData.endTime) {
      setModalError('Vui lòng nhập đủ Tên, Thời gian bắt đầu, Thời gian kết thúc');
      return;
    }
    if (new Date(eventData.endTime).getTime() <= new Date(eventData.startTime).getTime()) {
      setModalError('Thời gian kết thúc phải sau thời gian bắt đầu');
      return;
    }
    try {
      if (eventData._id) {
        await quizService.updateQuizEvent(eventData._id, eventData);
      } else {
        await quizService.createQuizEvent(eventData);
      }
      setModalError(null);
      setShowEventModal(false);
      setEditEvent(null);
      setNotice({ type: 'success', text: 'Đã lưu sự kiện quiz.' });
      await fetchMeta();
    } catch (err: unknown) {
      setModalError(getErrorMsg(err, 'Lỗi lưu sự kiện'));
    }
  };

  const requestStatusAction = (ev: QuizEventDTO, nextStatus: QuizEventStatus) => {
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
    const meta = labelMap[nextStatus];
    setConfirmState({
      title: meta.title,
      message: meta.msg,
      confirmText: meta.btn,
      variant: meta.variant,
      onConfirm: async () => {
        setBusyEventId(ev._id);
        try {
          await quizService.updateEventStatus(ev._id, nextStatus);
          setNotice({ type: 'success', text: `Đã cập nhật trạng thái "${ev.title}".` });
          await fetchMeta();
        } finally {
          setBusyEventId(null);
        }
      },
    });
  };

  const requestDistributeRewards = (ev: QuizEventDTO) => {
    setConfirmState({
      title: '🏆 Trao thưởng Top 1–2–3?',
      message: `Xác nhận chốt bảng xếp hạng và trao Rương + Xu + EXP + Vé cho Top 3 của "${ev.title}"? Thao tác này không thể hoàn tác.`,
      confirmText: '🏆 Trao thưởng ngay',
      variant: 'primary',
      onConfirm: async () => {
        setBusyEventId(ev._id);
        try {
          const res = await quizService.distributeEventRewards(ev._id);
          const msg = res.alreadyDistributed
            ? `Sự kiện "${ev.title}" đã được trao thưởng trước đó.`
            : `Đã trao thưởng cho ${res.result.distributedCount} người chơi Top đầu của "${ev.title}".`;
          setNotice({ type: 'success', text: msg });
          await fetchMeta();
        } finally {
          setBusyEventId(null);
        }
      },
    });
  };

  const requestDeleteEvent = (ev: QuizEventDTO) => {
    setConfirmState({
      title: 'Xóa sự kiện quiz?',
      message: `Bạn có chắc chắn muốn xóa sự kiện "${ev.title}"?`,
      confirmText: '🗑️ Xóa',
      variant: 'danger',
      onConfirm: async () => {
        setBusyEventId(ev._id);
        try {
          await quizService.deleteQuizEvent(ev._id);
          setNotice({ type: 'success', text: `Đã xóa sự kiện "${ev.title}".` });
          await fetchMeta();
        } finally {
          setBusyEventId(null);
        }
      },
    });
  };

  const saveTopic = async (topicData: Partial<QuizTopicDTO>) => {
    setModalError(null);
    if (!topicData?.name?.trim()) {
      setModalError('Vui lòng nhập tên chủ đề');
      return;
    }
    try {
      if (topicData._id) await quizService.updateQuizTopic(topicData._id, topicData);
      else await quizService.createQuizTopic(topicData);
      setModalError(null);
      setShowTopicModal(false);
      setEditTopic(null);
      await fetchMeta();
    } catch (err: unknown) {
      setModalError(getErrorMsg(err, 'Lỗi lưu chủ đề'));
    }
  };

  const saveQuestion = async (qData: Partial<QuizQuestionAdminDTO>) => {
    setModalError(null);
    const validOptions =
      Array.isArray(qData?.options) &&
      qData.options.length === 4 &&
      qData.options.every((opt) => opt.trim().length > 0);
    if (!qData?.topic || !qData.question?.trim() || !validOptions || qData.correctIndex === undefined) {
      setModalError('Nhập đủ chủ đề, câu hỏi, đúng 4 đáp án và đáp án đúng');
      return;
    }
    try {
      const topicId = typeof qData.topic === 'string' ? qData.topic : qData.topic._id;
      const payload = { ...qData, topic: topicId };
      if (qData._id) await quizService.updateQuizQuestion(qData._id, payload);
      else await quizService.createQuizQuestion(payload);
      setModalError(null);
      setShowQuestionModal(false);
      setEditQuestion(null);
      await Promise.all([fetchMeta(), fetchQuestions()]);
    } catch (err: unknown) {
      setModalError(getErrorMsg(err, 'Lỗi lưu câu hỏi'));
    }
  };

  const requestDeleteQuestion = (id: string) => {
    setConfirmState({
      title: 'Xóa câu hỏi?',
      message: 'Bạn có chắc chắn muốn xóa câu hỏi này khỏi ngân hàng đề?',
      confirmText: '🗑️ Xóa',
      variant: 'danger',
      onConfirm: async () => {
        await quizService.deleteQuizQuestion(id);
        await Promise.all([fetchMeta(), fetchQuestions()]);
      },
    });
  };

  const executeConfirm = async () => {
    if (!confirmState) return;
    try {
      setConfirmLoading(true);
      await confirmState.onConfirm();
      setConfirmState(null);
    } catch (err: unknown) {
      setNotice({ type: 'error', text: getErrorMsg(err, 'Thao tác thất bại') });
      setConfirmState(null);
    } finally {
      setConfirmLoading(false);
    }
  };

  const loadStats = async (eventId: string) => {
    if (!eventId) return;
    try {
      const res = await quizService.getQuizEventStats(eventId);
      setStats(res);
      setStatsEventId(eventId);
    } catch (err: unknown) {
      setNotice({ type: 'error', text: getErrorMsg(err, 'Lỗi tải thống kê') });
    }
  };

  return {
    events, topics, mysteryBoxes, weeklyConfig, loadingMeta, savingConfig, creatingWeekly, busyEventId,
    notice, setNotice, modalError, editEvent, setEditEvent, showEventModal, openEventModal, closeEventModal,
    editTopic, setEditTopic, showTopicModal, openTopicModal, closeTopicModal,
    questions, filterTopicId, setFilterTopicId, filterDifficulty, setFilterDifficulty,
    filterGrade, setFilterGrade, searchInput, setSearchInput, questionPage, setQuestionPage,
    questionTotal, questionTotalPages, loadingQuestions, editQuestion, setEditQuestion,
    showQuestionModal, openQuestionModal, closeQuestionModal, stats, statsEventId,
    confirmState, setConfirmState, confirmLoading, executeConfirm,
    updateWeeklyConfig, createWeeklyEvent, saveEvent, requestStatusAction,
    requestDistributeRewards, requestDeleteEvent, saveTopic, saveQuestion,
    requestDeleteQuestion, loadStats,
  };
}
