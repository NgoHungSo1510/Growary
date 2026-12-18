import React, { useEffect, useState } from 'react';
import type { AvatarFrameDTO } from '@shared';
import { avatarFrameAdminService } from '../../services/avatarFrameAdminService';

interface AvatarFrameGrantPanelProps {
    frames: AvatarFrameDTO[];
    initialUserIdOrEmail?: string;
    initialFrameId?: string;
    onCompleted?: () => void;
}

const DARK_INPUT: React.CSSProperties = { padding: 8, borderRadius: 6, border: '1px solid #334155', background: '#0F172A', color: '#FFF', width: '100%' };
const LABEL_CSS: React.CSSProperties = { display: 'block', fontSize: 11, color: '#94A3B8', marginBottom: 4 };

export const AvatarFrameGrantPanel: React.FC<AvatarFrameGrantPanelProps> = ({
    frames, initialUserIdOrEmail = '', initialFrameId = '', onCompleted,
}) => {
    const [userIdOrEmail, setUserIdOrEmail] = useState(initialUserIdOrEmail);
    const [frameId, setFrameId] = useState(initialFrameId || frames[0]?.frameId || '');
    const [reason, setReason] = useState('');
    const [submitting, setSubmitting] = useState<'grant' | 'revoke' | null>(null);
    const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

    useEffect(() => { if (initialUserIdOrEmail) setUserIdOrEmail(initialUserIdOrEmail); }, [initialUserIdOrEmail]);
    useEffect(() => {
        if (initialFrameId) setFrameId(initialFrameId);
        else if (!frameId && frames.length > 0) setFrameId(frames[0].frameId);
    }, [initialFrameId, frames, frameId]);

    const runAction = async (mode: 'grant' | 'revoke') => {
        if (!userIdOrEmail.trim() || !frameId.trim()) {
            setFeedback({ type: 'err', text: 'Vui lòng nhập email/ID người chơi và chọn khung.' });
            return;
        }
        setSubmitting(mode);
        setFeedback(null);
        try {
            if (mode === 'grant') {
                const res = await avatarFrameAdminService.grantFrame({
                    userIdOrEmail: userIdOrEmail.trim(), frameId: frameId.trim(), reason: reason.trim() || undefined,
                });
                const r = res.result;
                const detail = r.convertedDuplicate && r.conversion
                    ? `Đã sở hữu → Quy đổi trùng (+${r.conversion.coins} Xu, +${r.conversion.tickets} Vé, +${r.conversion.xp} EXP)`
                    : `Đã cấp khung "${r.frame.name}"`;
                setFeedback({ type: 'ok', text: `✅ ${res.user.email}: ${detail}` });
            } else {
                const res = await avatarFrameAdminService.revokeFrame({ userIdOrEmail: userIdOrEmail.trim(), frameId: frameId.trim() });
                setFeedback({
                    type: 'ok',
                    text: `🗑️ Đã thu hồi "${res.frameId}" từ ${res.user.email}${res.unequipped ? ' (đã gỡ khỏi avatar)' : ''}.`,
                });
            }
            onCompleted?.();
        } catch (err: unknown) {
            setFeedback({ type: 'err', text: `❌ ${err instanceof Error ? err.message : 'Thao tác thất bại'}` });
        } finally {
            setSubmitting(null);
        }
    };

    return (
        <div style={{ background: '#1E293B', borderRadius: 12, padding: 16, marginBottom: 16, border: '1px solid #334155' }}>
            <h4 style={{ margin: '0 0 10px 0', color: '#F8FAFC' }}>🎁 Cấp / Thu hồi Khung Avatar nhanh cho User</h4>
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1.5fr 1fr auto auto', gap: 8, alignItems: 'end' }}>
                <div>
                    <label style={LABEL_CSS}>Email / Username / User ID</label>
                    <input style={DARK_INPUT} value={userIdOrEmail} placeholder="VD: test123@gmail.com" onChange={(e) => setUserIdOrEmail(e.target.value)} />
                </div>
                <div>
                    <label style={LABEL_CSS}>Chọn Khung Avatar</label>
                    <select style={DARK_INPUT} value={frameId} onChange={(e) => setFrameId(e.target.value)}>
                        {frames.map((f) => (
                            <option key={f.frameId} value={f.frameId}>[{f.sourcePool}/{f.rarity}] {f.name} ({f.frameId})</option>
                        ))}
                    </select>
                </div>
                <div>
                    <label style={LABEL_CSS}>Lý do (tùy chọn)</label>
                    <input style={DARK_INPUT} value={reason} placeholder="VD: Quà sự kiện" onChange={(e) => setReason(e.target.value)} />
                </div>
                <button type="button" disabled={submitting !== null} onClick={() => void runAction('grant')} style={{ background: '#10B981', color: '#FFF', padding: '9px 14px', borderRadius: 6, fontWeight: 700 }}>
                    {submitting === 'grant' ? '⏳...' : '🎁 Cấp Khung'}
                </button>
                <button type="button" disabled={submitting !== null} onClick={() => void runAction('revoke')} style={{ background: '#EF4444', color: '#FFF', padding: '9px 14px', borderRadius: 6, fontWeight: 700 }}>
                    {submitting === 'revoke' ? '⏳...' : '🚫 Thu Hồi'}
                </button>
            </div>
            {feedback && <div style={{ marginTop: 10, fontSize: 13, color: feedback.type === 'ok' ? '#86EFAC' : '#FCA5A5' }}>{feedback.text}</div>}
        </div>
    );
};
