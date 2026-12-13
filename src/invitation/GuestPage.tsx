import { useEffect, useState } from 'react';
import { INVITATION_ID } from '../domain';
import { errorReason, isLocalDemo, repository, type GuestData } from '../services/repository';
import { GuestNotice } from './GuestNotice';
import { InvitationCard } from './InvitationCard';

export function GuestPage() {
  const query = new URLSearchParams(location.search);
  const rawId = query.get('id');
  const id = rawId ?? (isLocalDemo() ? 'demo' : '');
  const valid = INVITATION_ID.test(id) || (id === 'demo' && isLocalDemo());
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ forAttempt: number; data?: GuestData; error?: string }>();
  const [avatar, setAvatar] = useState<{ id: string; source: string }>();
  useEffect(() => {
    if (!valid) return;
    let live = true;
    repository()
      .then((repo) => repo.guest(id))
      .then(
        (data) => {
          if (live) setResult({ forAttempt: attempt, data });
        },
        (error) => {
          if (live) setResult({ forAttempt: attempt, error: errorReason(error) });
        },
      );
    return () => {
      live = false;
    };
  }, [attempt, id, valid]);
  const avatarId = result?.forAttempt === attempt && result.data?.hasAvatar ? id : undefined;
  useEffect(() => {
    if (!avatarId) return;
    let live = true;
    repository()
      .then((repo) => repo.avatar(avatarId))
      .then(
        (source) => {
          if (live) setAvatar({ id: avatarId, source });
        },
        () => {
          if (live) setAvatar(undefined);
        },
      );
    return () => {
      live = false;
    };
  }, [avatarId]);
  if (!id)
    return (
      <GuestNotice
        title="Thiệp mời của Phương Thảo"
        message="Mở đường dẫn riêng mà Thảo đã gửi để xem thiệp."
      />
    );
  if (!valid)
    return (
      <GuestNotice
        title="Đường dẫn thiệp không hợp lệ"
        message="Kiểm tra lại đường dẫn hoặc xin Thảo gửi lại thiệp."
      />
    );
  if (result?.forAttempt !== attempt) return <GuestNotice busy title="Đang mở thiệp" />;
  if (result.data) {
    const invitation =
      avatarId && avatar?.id === avatarId
        ? { ...result.data.invitation, avatarData: avatar.source }
        : result.data.invitation;
    return <InvitationCard key={id} {...result.data} invitation={invitation} demo={isLocalDemo()} />;
  }
  if (result.error === 'missing' || result.error === 'denied') {
    return (
      <GuestNotice
        title="Thiệp này không còn khả dụng"
        message="Thiệp có thể chưa được mở, đã bị thu hồi hoặc đường dẫn không tồn tại. Bạn có thể hỏi Thảo để nhận lại thiệp."
      />
    );
  }
  return (
    <GuestNotice
      title={result.error === 'offline' ? 'Chưa kết nối được' : 'Chưa mở được thiệp'}
      message="Kiểm tra kết nối hoặc thử lại sau ít phút."
      retry={() => setAttempt(attempt + 1)}
    />
  );
}
