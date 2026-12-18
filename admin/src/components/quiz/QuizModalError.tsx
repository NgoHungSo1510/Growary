import React from 'react';

interface QuizModalErrorProps {
  error?: string | null;
}

/**
 * Displays inline validation or API error feedback inside Quiz admin modals above footer buttons.
 */
export const QuizModalError: React.FC<QuizModalErrorProps> = ({ error }) => {
  if (!error) return null;

  return (
    <div
      role="alert"
      style={{
        margin: '0 24px 16px',
        padding: '10px 14px',
        borderRadius: 8,
        background: 'var(--danger-light)',
        border: '1px solid #FCA5A5',
        color: '#991B1B',
        fontSize: 13,
        fontWeight: 600,
        lineHeight: 1.4,
      }}
    >
      ⚠️ {error}
    </div>
  );
};

export default QuizModalError;
