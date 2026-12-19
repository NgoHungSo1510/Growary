import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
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
import {
  DEFAULT_WEEKLY_CONFIG,
  getQuizErrorMsg,
  getEventStatusActionMeta,
  buildValidatedQuestionPayload,
} from './quizAdminHelpers';

export type QuizAdminTab = 'events' | 'topics' | 'questions' | 'stats';
export const QUESTIONS_PAGE_LIMIT = 25;

export interface QuizConfirmState {
  title: string;
  message: string;
  confirmText: string;
  variant: 'primary' | 'danger';
  onConfirm: () => Promise<void>;
}

/**
 * Custom hook encapsulating Quiz Management state, API calls, and confirmation workflows.
 *
 * @param activeTab Currently selected admin tab
 * @returns State slices and action handlers for QuizManagementPage
 */
export function useQuizAdmin(activeTab: QuizAdminTab) {
  const navigate = useNavigate();
  const [events, setEvents] = useState<QuizEventDTO[]>([]);
  const [topics, setTopics] = useState<QuizTopicAdminDTO[]>([]);
  const [mysteryBoxes, setMysteryBoxes] = useState<GachaMysteryBoxOption[]>([]);
  const [weeklyConfig, setWeeklyConfig] = useState<QuizWeeklyAutoConfigDTO>(DEFAULT_WEEKLY_CONFIG);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);
  const [creatingWeekly, setCreatingWeekly] = useState(false);
  const [scheduling3Months, setScheduling3Months] = useState(false);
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
      setNotice({ type: 'error', text: getQuizErrorMsg(err, 'Lỗi tải dữ liệu') });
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
      setNotice({ type: 'error', text: getQuizErrorMsg(err, 'Lỗi tải danh sách câu hỏi') });
    } finally {
      setLoadingQuestions(false);
    }
  }, [questionPage, filterTopicId, filterDifficulty, filterGrade, debouncedSearch]);

  useEffect(() => {
    void fetchMeta();
  }, [fetchMeta]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    const timer = window.setTimeout(() => {
      setDebouncedSearch((prev) => {
        if (prev !== trimmed) setQuestionPage(1);
        return trimmed;
      });
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (activeTab === 'questions') void fetchQuestions();
  }, [activeTab, fetchQuestions]);

  const openEventModal = (ev: Partial<QuizEventDTO> | null) => { setModalError(null); setEditEvent(ev); setShowEventModal(true); };
  const closeEventModal = () => { setModalError(null); setShowEventModal(false); };
  const openTopicModal = (topic: Partial<QuizTopicDTO> | null) => { setModalError(null); setEditTopic(topic); setShowTopicModal(true); };
  const closeTopicModal = () => { setModalError(null); setShowTopicModal(false); };
  const openQuestionModal = (question: Partial<QuizQuestionAdminDTO> | null) => { setModalError(null); setEditQuestion(question); setShowQuestionModal(true); };
  const closeQuestionModal = () => { setModalError(null); setShowQuestionModal(false); };

  const updateWeeklyConfig = async (next: QuizWeeklyAutoConfigDTO): Promise<boolean> => {
    try {
      setSavingConfig(true);
      const res = await quizService.updateWeeklyConfig(next);
      setWeeklyConfig(res.config);
      setNotice({ type: 'success', text: 'Đã cập nhật cấu hình cuộc thi Quiz tuần.' });
      return true;
    } catch (err: unknown) {
      setNotice({ type: 'error', text: getQuizErrorMsg(err, 'Lỗi cập nhật cấu hình tuần') });
      return false;
    } finally {
      setSavingConfig(false);
    }
  };

  const createWeeklyEvent = async () => {
    try {
      setCreatingWeekly(true);
      const res = await quizService.createWeeklyEvent();
      if (res.requiresConfirmation) {
        const msg = res.message || 'Hàng chờ thưởng Quiz đang trống — vui lòng kiểm tra/reroll và chốt thưởng trước khi tạo cuộc thi.';
        window.alert(msg);
        navigate(`/events?tab=reward-pool&subtab=quiz&pendingSlotId=${res.pendingSlot._id}`, {
          state: { pendingNotice: msg },
        });
        return;
      }
      setNotice({ type: 'success', text: `Đã tạo cuộc thi tuần: "${res.event.title}"` });
      await fetchMeta();
    } catch (err: unknown) {
      setNotice({ type: 'error', text: getQuizErrorMsg(err, 'Không thể tạo cuộc thi tuần') });
    } finally {
      setCreatingWeekly(false);
    }
  };

  const scheduleThreeMonths = async () => {
    setConfirmState({
      title: '🗓️ Lên lịch Chuỗi Quiz 3 Tháng?',
      message: 'Xác nhận tạo lịch 12 tuần Quiz liên tiếp (3 tháng, 3 lượt/ngày)? Các tuần đã tồn tại hoặc đang tạm dừng sẽ được giữ nguyên.',
      confirmText: '🗓️ Lên lịch 12 Tuần',
      variant: 'primary',
      onConfirm: async () => {
        setScheduling3Months(true);
        try {
          const res = await quizService.scheduleThreeMonthQuiz();
          setNotice({ type: 'success', text: `Đã lên lịch ${res.createdCount} tuần Quiz mới (bỏ qua ${res.skippedCount} tuần đã tồn tại).` });
          await fetchMeta();
        } finally { setScheduling3Months(false); }
      },
    });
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
        const updatePayload: Partial<QuizEventDTO> = {
          ...eventData,
          weeklyRewards: eventData.weeklyRewards === null ? null : eventData.weeklyRewards,
        };
        await quizService.updateQuizEvent(eventData._id, updatePayload);
      } else {
        const { weeklyRewards, ...rest } = eventData;
        const createPayload: Partial<QuizEventDTO> = weeklyRewards ? { ...rest, weeklyRewards } : rest;
        await quizService.createQuizEvent(createPayload);
      }
      setModalError(null);
      setShowEventModal(false);
      setEditEvent(null);
      setNotice({ type: 'success', text: 'Đã lưu sự kiện quiz.' });
      await fetchMeta();
    } catch (err: unknown) {
      setModalError(getQuizErrorMsg(err, 'Lỗi lưu sự kiện'));
    }
  };

  const requestStatusAction = (ev: QuizEventDTO, nextStatus: QuizEventStatus) => {
    const meta = getEventStatusActionMeta(ev, nextStatus);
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
      setModalError(getQuizErrorMsg(err, 'Lỗi lưu chủ đề'));
    }
  };

  const saveQuestion = async (qData: Partial<QuizQuestionAdminDTO>) => {
    setModalError(null);
    const { payload, error } = buildValidatedQuestionPayload(qData);
    if (error || !payload) {
      setModalError(error ?? 'Dữ liệu câu hỏi không hợp lệ');
      return;
    }
    try {
      if (qData._id) await quizService.updateQuizQuestion(qData._id, payload);
      else await quizService.createQuizQuestion(payload);
      setModalError(null);
      setShowQuestionModal(false);
      setEditQuestion(null);
      await Promise.all([fetchMeta(), fetchQuestions()]);
    } catch (err: unknown) {
      setModalError(getQuizErrorMsg(err, 'Lỗi lưu câu hỏi'));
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
      setNotice({ type: 'error', text: getQuizErrorMsg(err, 'Thao tác thất bại') });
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
      setNotice({ type: 'error', text: getQuizErrorMsg(err, 'Lỗi tải thống kê') });
    }
  };

  return {
    events, topics, mysteryBoxes, weeklyConfig, loadingMeta, savingConfig, creatingWeekly, scheduling3Months, busyEventId,
    notice, setNotice, modalError, editEvent, setEditEvent, showEventModal, openEventModal, closeEventModal,
    editTopic, setEditTopic, showTopicModal, openTopicModal, closeTopicModal,
    questions, filterTopicId, setFilterTopicId, filterDifficulty, setFilterDifficulty,
    filterGrade, setFilterGrade, searchInput, setSearchInput, questionPage, setQuestionPage,
    questionTotal, questionTotalPages, loadingQuestions, editQuestion, setEditQuestion,
    showQuestionModal, openQuestionModal, closeQuestionModal, stats, statsEventId,
    confirmState, setConfirmState, confirmLoading, executeConfirm,
    updateWeeklyConfig, createWeeklyEvent, scheduleThreeMonths, saveEvent, requestStatusAction,
    requestDistributeRewards, requestDeleteEvent, saveTopic, saveQuestion,
    requestDeleteQuestion, loadStats,
  };
}
