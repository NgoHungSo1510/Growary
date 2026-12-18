import React from 'react';
import { QuizDifficulty, QuizQuestionAdminDTO, QuizTopicAdminDTO } from '@shared';

interface QuizQuestionsTableProps {
  questions: QuizQuestionAdminDTO[];
  topics: QuizTopicAdminDTO[];
  filterTopicId: string;
  filterDifficulty: QuizDifficulty | '';
  filterGrade: number | '';
  searchText: string;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  loading?: boolean;
  onFilterTopicChange: (topicId: string) => void;
  onFilterDifficultyChange: (difficulty: QuizDifficulty | '') => void;
  onFilterGradeChange: (grade: number | '') => void;
  onSearchChange: (search: string) => void;
  onPageChange: (nextPage: number) => void;
  onEdit: (q: QuizQuestionAdminDTO) => void;
  onDelete: (id: string) => void;
}

const inputStyle: React.CSSProperties = {
  padding: '8px 12px',
  borderRadius: 8,
  border: '1px solid var(--border)',
  fontSize: 14,
};

export const QuizQuestionsTable: React.FC<QuizQuestionsTableProps> = ({
  questions,
  topics,
  filterTopicId,
  filterDifficulty,
  filterGrade,
  searchText,
  page,
  limit,
  total,
  totalPages,
  loading = false,
  onFilterTopicChange,
  onFilterDifficultyChange,
  onFilterGradeChange,
  onSearchChange,
  onPageChange,
  onEdit,
  onDelete,
}) => {
  return (
    <>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', marginBottom: 16 }}>
        <select value={filterTopicId} onChange={(e) => onFilterTopicChange(e.target.value)} style={inputStyle}>
          <option value="">Tất cả chủ đề</option>
          {topics.map((t) => (
            <option key={t._id} value={t._id}>{t.name}</option>
          ))}
        </select>

        <select
          value={filterGrade === '' ? '' : String(filterGrade)}
          onChange={(e) => onFilterGradeChange(e.target.value ? Number(e.target.value) : '')}
          style={inputStyle}
        >
          <option value="">Tất cả lớp</option>
          {[8, 9, 10, 11, 12].map((g) => (
            <option key={g} value={g}>Lớp {g}</option>
          ))}
        </select>

        <select
          value={filterDifficulty}
          onChange={(e) => onFilterDifficultyChange(e.target.value as QuizDifficulty | '')}
          style={inputStyle}
        >
          <option value="">Tất cả độ khó</option>
          <option value="easy">Dễ</option>
          <option value="medium">Trung bình</option>
          <option value="hard">Khó</option>
        </select>

        <input
          type="search"
          value={searchText}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm nội dung câu hỏi..."
          style={{ ...inputStyle, minWidth: 220, flex: '1 1 220px' }}
        />

        <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
          {loading ? 'Đang tải...' : `${total} câu hỏi`}
        </span>
      </div>

      <div className="table-wrapper">
        <table className="table">
          <thead>
            <tr>
              <th>#</th>
              <th>Câu hỏi</th>
              <th>Chủ đề</th>
              <th>Lớp</th>
              <th>Đáp án đúng</th>
              <th>Độ khó</th>
              <th>Giải thích</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {questions.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: 24, color: 'var(--text-secondary)' }}>
                  {loading ? 'Đang tải danh sách câu hỏi...' : 'Không tìm thấy câu hỏi phù hợp.'}
                </td>
              </tr>
            ) : (
              questions.map((q, i) => {
                const topicName =
                  typeof q.topic === 'object' && q.topic
                    ? q.topic.name
                    : topics.find((t) => t._id === q.topic)?.name || 'Chủ đề';
                const topicColor =
                  typeof q.topic === 'object' && q.topic ? q.topic.colorAccent : '#2563EB';
                const rowNumber = (page - 1) * limit + i + 1;

                return (
                  <tr key={q._id}>
                    <td>{rowNumber}</td>
                    <td style={{ maxWidth: 280 }}>{q.question}</td>
                    <td>
                      <span
                        style={{
                          background: topicColor,
                          color: '#FFF',
                          padding: '2px 8px',
                          borderRadius: 10,
                          fontSize: 11,
                        }}
                      >
                        {topicName}
                      </span>
                    </td>
                    <td>{q.grade ? `Lớp ${q.grade}` : 'Chung'}</td>
                    <td style={{ color: '#22C55E', fontWeight: 'bold', maxWidth: 200 }}>
                      {['A', 'B', 'C', 'D'][q.correctIndex]}. {q.options[q.correctIndex]}
                    </td>
                    <td>
                      <span className={`badge badge--${{ easy: 'success', medium: 'info', hard: 'danger' }[q.difficulty]}`}>
                        {q.difficulty}
                      </span>
                    </td>
                    <td
                      style={{ maxWidth: 220, fontSize: 12, color: 'var(--text-secondary)' }}
                      title={q.explanation ?? ''}
                    >
                      {q.explanation
                        ? q.explanation.length > 65
                          ? `${q.explanation.slice(0, 65)}...`
                          : q.explanation
                        : '—'}
                    </td>
                    <td>
                      <div className="table-actions">
                        <button className="btn btn--secondary btn--sm" onClick={() => onEdit(q)}>✏️</button>
                        <button className="btn btn--danger btn--sm" onClick={() => onDelete(q._id)}>🗑️</button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 }}>
        <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
          Trang {page} / {totalPages} ({total} câu)
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className="btn btn--secondary btn--sm"
            disabled={page <= 1 || loading}
            onClick={() => onPageChange(page - 1)}
          >
            ← Prev
          </button>
          <button
            className="btn btn--secondary btn--sm"
            disabled={page >= totalPages || loading}
            onClick={() => onPageChange(page + 1)}
          >
            Next →
          </button>
        </div>
      </div>
    </>
  );
};

export default QuizQuestionsTable;
