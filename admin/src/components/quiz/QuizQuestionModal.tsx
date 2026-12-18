import React, { useState } from 'react';
import { QuizQuestionAdminDTO, QuizDifficulty, QuizSubject } from '@shared';
import { QuizModalError } from './QuizModalError';

interface QuizQuestionModalProps {
  isOpen: boolean;
  question: Partial<QuizQuestionAdminDTO> | null;
  topics: { _id: string; name: string }[];
  error?: string | null;
  onClose: () => void;
  onSave: (question: Partial<QuizQuestionAdminDTO>) => Promise<void>;
  onChange: React.Dispatch<React.SetStateAction<Partial<QuizQuestionAdminDTO> | null>>;
}

const GRADE_OPTIONS = [8, 9, 10, 11, 12];

const SUBJECT_OPTIONS: { value: QuizSubject; label: string }[] = [
  { value: 'general', label: 'Tổng hợp (General)' },
  { value: 'english', label: 'Tiếng Anh (English)' },
  { value: 'history', label: 'Lịch sử (History)' },
  { value: 'geography', label: 'Địa lý (Geography)' },
  { value: 'civics', label: 'GDCD (Civics)' },
  { value: 'literature', label: 'Ngữ văn (Literature)' },
  { value: 'social', label: 'Xã hội (Social)' },
];

const fieldStyle: React.CSSProperties = {
  padding: '8px 12px',
  borderRadius: 8,
  border: '1px solid var(--border)',
  fontSize: 14,
};

export const QuizQuestionModal: React.FC<QuizQuestionModalProps> = ({
  isOpen,
  question,
  topics,
  error,
  onClose,
  onSave,
  onChange,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen || !question) return null;

  const currentTopicId = typeof question.topic === 'string'
    ? question.topic
    : question.topic?._id ?? '';
  const explanationLen = (question.explanation ?? '').trim().length;
  const hasInvalidExplanationLen = explanationLen > 0 && (explanationLen < 5 || explanationLen > 500);

  const handleSave = async () => {
    try {
      setIsSubmitting(true);
      await onSave(question);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => !isSubmitting && onClose()}>
      <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
        <div className="modal__header">
          <h2 className="modal__title">{question._id ? 'Sửa Câu Hỏi' : 'Thêm Câu Hỏi'}</h2>
          <button className="modal__close" onClick={onClose} disabled={isSubmitting}>✕</button>
        </div>
        <div className="modal__body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: 13, fontWeight: 'bold' }}>Chủ đề *</label>
            <select
              value={currentTopicId}
              onChange={(e) => onChange((p) => ({ ...p!, topic: e.target.value }))}
              style={fieldStyle}
            >
              <option value="">Chọn chủ đề</option>
              {topics.map((t) => (
                <option key={t._id} value={t._id}>{t.name}</option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: 13, fontWeight: 'bold' }}>Câu hỏi *</label>
            <textarea
              value={question.question ?? ''}
              rows={3}
              onChange={(e) => onChange((p) => ({ ...p!, question: e.target.value }))}
              style={{ ...fieldStyle, resize: 'vertical' }}
            />
          </div>

          {['A', 'B', 'C', 'D'].map((label, idx) => (
            <div key={idx} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <label style={{ fontSize: 13, fontWeight: 'bold', width: 24 }}>{label}</label>
              <input
                value={question.options?.[idx] ?? ''}
                style={{ ...fieldStyle, flex: 1 }}
                onChange={(e) => {
                  const opts = [...(question.options || ['', '', '', ''])];
                  opts[idx] = e.target.value;
                  onChange((p) => ({ ...p!, options: opts }));
                }}
              />
              <input
                type="radio"
                checked={question.correctIndex === idx}
                onChange={() => onChange((p) => ({ ...p!, correctIndex: idx }))}
                title="Đáp án đúng"
              />
            </div>
          ))}
          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
            ☝️ Chọn radio để đánh dấu đáp án đúng
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 13, fontWeight: 'bold' }}>Độ khó</label>
              <select
                value={question.difficulty ?? 'medium'}
                onChange={(e) => onChange((p) => ({ ...p!, difficulty: e.target.value as QuizDifficulty }))}
                style={fieldStyle}
              >
                <option value="easy">Dễ</option>
                <option value="medium">Trung bình</option>
                <option value="hard">Khó</option>
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 13, fontWeight: 'bold' }}>Lớp</label>
              <select
                value={question.grade ? String(question.grade) : ''}
                onChange={(e) =>
                  onChange((p) => ({
                    ...p!,
                    grade: e.target.value ? Number(e.target.value) : undefined,
                  }))
                }
                style={fieldStyle}
              >
                <option value="">Chung / Không phân lớp</option>
                {GRADE_OPTIONS.map((g) => (
                  <option key={g} value={g}>Lớp {g}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <label style={{ fontSize: 13, fontWeight: 'bold' }}>Môn học</label>
              <select
                value={question.subject ?? ''}
                onChange={(e) =>
                  onChange((p) => ({
                    ...p!,
                    subject: e.target.value ? (e.target.value as QuizSubject) : undefined,
                  }))
                }
                style={fieldStyle}
              >
                <option value="">Mặc định (theo chủ đề)</option>
                {SUBJECT_OPTIONS.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <label style={{ fontSize: 13, fontWeight: 'bold' }}>
              Giải thích đáp án (không bắt buộc, 5–500 ký tự nếu nhập)
            </label>
            <textarea
              value={question.explanation ?? ''}
              rows={2}
              maxLength={500}
              placeholder="Ví dụ: Hà Nội là thủ đô của nước CHXHCN Việt Nam..."
              onChange={(e) => onChange((p) => ({ ...p!, explanation: e.target.value }))}
              style={{ ...fieldStyle, resize: 'vertical' }}
            />
            {hasInvalidExplanationLen && (
              <span style={{ fontSize: 12, color: '#DC2626' }}>
                Giải thích phải để trống hoặc có ít nhất 5 ký tự (hiện tại: {explanationLen}).
              </span>
            )}
          </div>
        </div>
        <QuizModalError error={error} />
        <div className="modal__footer">
          <button className="btn btn--secondary" onClick={onClose} disabled={isSubmitting}>
            Hủy
          </button>
          <button className="btn btn--primary" onClick={handleSave} disabled={isSubmitting}>
            {isSubmitting ? 'Đang lưu...' : '💾 Lưu'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default QuizQuestionModal;
