import { useState } from 'react';
import {
  QuizEventModal,
  QuizTopicModal,
  QuizQuestionModal,
  QuizEventsTable,
  QuizTopicsTable,
  QuizQuestionsTable,
  QuizStatsView,
  QuizWeeklyConfigBar,
  QuizStreakConfigPanel,
} from '../components/quiz';
import { ConfirmModal } from '../components/common';
import { useQuizAdmin, QuizAdminTab, QUESTIONS_PAGE_LIMIT } from '../hooks/useQuizAdmin';

export default function QuizManagementPage({ embedded = false }: { embedded?: boolean } = {}) {
  const [tab, setTab] = useState<QuizAdminTab>('events');
  const quiz = useQuizAdmin(tab);

  const activeEvent = quiz.events.find((e) => e.status === 'active');
  const requiredQuestions = activeEvent ? activeEvent.questionsPerAttempt : 0;

  return (
    <div className={embedded ? undefined : 'page-container'} style={embedded ? { padding: 0 } : undefined}>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
        <h2 style={{ fontSize: 24, margin: 0 }}>🧠 Quản Lý Trắc Nghiệm (Tri Thức Đấu Trí)</h2>
        {tab === 'events' && (
          <button
            className="btn btn--primary"
            onClick={() => {
              quiz.openEventModal({
                status: 'upcoming',
                colorBg: '#2563EB',
                colorIcon: '#FFFFFF',
                iconName: 'quiz',
                rewardPerCorrect: 50,
                maxAttemptsPerUser: 3,
                attemptCooldownHours: 24,
                questionsPerAttempt: 5,
              });
            }}
          >
            + Tạo Sự Kiện
          </button>
        )}
        {tab === 'topics' && (
          <button
            className="btn btn--primary"
            onClick={() => {
              quiz.openTopicModal({ colorAccent: '#2563EB', iconName: 'quiz', isActive: true });
            }}
          >
            + Thêm Chủ Đề
          </button>
        )}
        {tab === 'questions' && (
          <button
            className="btn btn--primary"
            onClick={() => {
              quiz.openQuestionModal({ options: ['', '', '', ''], correctIndex: 0, difficulty: 'medium' });
            }}
          >
            + Thêm Câu Hỏi
          </button>
        )}
      </div>

      {quiz.notice && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '10px 14px',
            marginBottom: 14,
            borderRadius: 8,
            background: quiz.notice.type === 'error' ? 'var(--danger-light)' : 'var(--success-light)',
            color: quiz.notice.type === 'error' ? '#991B1B' : '#065F46',
            fontSize: 13,
            fontWeight: 600,
          }}
        >
          <span>{quiz.notice.text}</span>
          <button
            type="button"
            onClick={() => quiz.setNotice(null)}
            style={{ background: 'none', color: 'inherit', fontWeight: 700, padding: '0 4px' }}
          >
            ✕
          </button>
        </div>
      )}

      <div className="tab-bar" style={{ display: 'flex', gap: 8, marginBottom: 24, borderBottom: '2px solid var(--border)' }}>
        {(['events', 'topics', 'questions', 'stats'] as QuizAdminTab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding: '10px 20px',
              border: 'none',
              background: 'none',
              fontWeight: tab === t ? 'bold' : 'normal',
              borderBottom: tab === t ? '3px solid #2563EB' : '3px solid transparent',
              color: tab === t ? '#2563EB' : 'var(--text-secondary)',
              cursor: 'pointer',
              fontSize: 14,
              transition: 'all 0.2s',
            }}
          >
            {{ events: '📅 Sự Kiện', topics: '📚 Chủ Đề', questions: '❓ Câu Hỏi', stats: '📊 Thống Kê' }[t]}
          </button>
        ))}
      </div>

      {tab === 'events' && (
        <>
          <QuizWeeklyConfigBar
            config={quiz.weeklyConfig}
            loading={quiz.loadingMeta}
            savingConfig={quiz.savingConfig}
            creatingWeekly={quiz.creatingWeekly}
            scheduling3Months={quiz.scheduling3Months}
            onUpdateConfig={quiz.updateWeeklyConfig}
            onCreateWeekly={quiz.createWeeklyEvent}
            onSchedule3Months={quiz.scheduleThreeMonths}
          />
          <QuizStreakConfigPanel />
          <QuizEventsTable
            events={quiz.events}
            topics={quiz.topics}
            busyEventId={quiz.busyEventId}
            onEdit={(ev) => quiz.openEventModal(ev)}
            onViewStats={(id) => { setTab('stats'); void quiz.loadStats(id); }}
            onStatusAction={quiz.requestStatusAction}
            onDistributeRewards={quiz.requestDistributeRewards}
            onDelete={quiz.requestDeleteEvent}
          />
        </>
      )}

      {tab === 'topics' && (
        <QuizTopicsTable
          topics={quiz.topics}
          requiredQuestions={requiredQuestions}
          onEdit={(t) => quiz.openTopicModal(t)}
        />
      )}

      {tab === 'questions' && (
        <QuizQuestionsTable
          questions={quiz.questions}
          topics={quiz.topics}
          filterTopicId={quiz.filterTopicId}
          filterDifficulty={quiz.filterDifficulty}
          filterGrade={quiz.filterGrade}
          searchText={quiz.searchInput}
          page={quiz.questionPage}
          limit={QUESTIONS_PAGE_LIMIT}
          total={quiz.questionTotal}
          totalPages={quiz.questionTotalPages}
          loading={quiz.loadingQuestions}
          onFilterTopicChange={(v) => { quiz.setFilterTopicId(v); quiz.setQuestionPage(1); }}
          onFilterDifficultyChange={(v) => { quiz.setFilterDifficulty(v); quiz.setQuestionPage(1); }}
          onFilterGradeChange={(v) => { quiz.setFilterGrade(v); quiz.setQuestionPage(1); }}
          onSearchChange={quiz.setSearchInput}
          onPageChange={quiz.setQuestionPage}
          onEdit={(q) => quiz.openQuestionModal(q)}
          onDelete={quiz.requestDeleteQuestion}
        />
      )}

      {tab === 'stats' && (
        <QuizStatsView
          events={quiz.events}
          stats={quiz.stats}
          statsEventId={quiz.statsEventId}
          onSelectEvent={quiz.loadStats}
        />
      )}

      <QuizEventModal
        isOpen={quiz.showEventModal}
        event={quiz.editEvent}
        topics={quiz.topics}
        mysteryBoxes={quiz.mysteryBoxes}
        error={quiz.modalError}
        onClose={quiz.closeEventModal}
        onSave={quiz.saveEvent}
        onChange={quiz.setEditEvent}
      />
      <QuizTopicModal
        isOpen={quiz.showTopicModal}
        topic={quiz.editTopic}
        error={quiz.modalError}
        onClose={quiz.closeTopicModal}
        onSave={quiz.saveTopic}
        onChange={quiz.setEditTopic}
      />
      <QuizQuestionModal
        isOpen={quiz.showQuestionModal}
        question={quiz.editQuestion}
        topics={quiz.topics}
        error={quiz.modalError}
        onClose={quiz.closeQuestionModal}
        onSave={quiz.saveQuestion}
        onChange={quiz.setEditQuestion}
      />
      <ConfirmModal
        isOpen={Boolean(quiz.confirmState)}
        title={quiz.confirmState?.title ?? ''}
        message={quiz.confirmState?.message ?? ''}
        confirmText={quiz.confirmState?.confirmText}
        variant={quiz.confirmState?.variant ?? 'primary'}
        isLoading={quiz.confirmLoading}
        onConfirm={() => void quiz.executeConfirm()}
        onClose={() => !quiz.confirmLoading && quiz.setConfirmState(null)}
      />
    </div>
  );
}
