import { AudioProvider } from '../audio/AudioProvider';
import { AudioSettings } from '../audio/AudioSettings';
import { useEffect, useState } from 'react';
import { expandInvitationId, INVITATION_ID } from '../domain';
import { errorReason, isLocalDemo, repository, type GuestData } from '../services/repository';
import { GuestNotice } from './GuestNotice';
import { asset, greetingAsset, InvitationCard } from './InvitationCard';
import { OpeningExperience } from './OpeningExperience';

// Progress is measured by completed loading tasks, not by a simulated timer.
const artwork = [
  'sky.webp', 'hero-type.webp', 'flower-full.svg',
  'polaroid.webp', 'portrait.webp', 'nameplate.webp', 'host-title.svg', 'hero-subtitle.svg',
  'hero-title.svg', 'date-ornament.svg',
  'ticket.webp', 'avatar.webp', 'countdown-shape.svg', 'countdown-title.svg',
  'wish-paper.webp', 'cat.webp', 'send-shape.webp',
];
const fontFaces = [
  '500 20px "Barlow Condensed"', '600 20px "Barlow Condensed"',
  '400 16px "Bricolage Grotesque"', '700 16px "Bricolage Grotesque"',
];
const fontSample = 'Thư mời tham dự – Đàm Thị Phương Thảo – Việt Nam 0123456789 Ắ Ấ Ế Ễ Ộ Ữ ự ễ ộ';
const totalTasks = artwork.length + fontFaces.length + 2; // Guest data and avatar are separate tasks.

function withTimeout<T>(promise: Promise<T>, ms = 20000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Loading timed out')), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error: unknown) => { clearTimeout(timer); reject(error); },
    );
  });
}

function preloadImage(source: string): Promise<void> {
  return withTimeout(new Promise<void>((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      if (typeof image.decode === 'function') void image.decode().then(resolve, () => resolve());
      else resolve();
    };
    image.onerror = () => reject(new Error('Unable to load invitation artwork'));
    image.src = source;
  }));
}

function GuestExperience({ id, retry }: { id: string; retry: () => void }) {
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<{ data?: GuestData; error?: string }>();
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    let live = true;
    let complete = 0;
    let failed = false;
    let readyTimer: ReturnType<typeof setTimeout> | undefined;
    const done = () => {
      complete += 1;
      if (live && !failed) setProgress(Math.min(100, Math.round(100 * complete / totalTasks)));
    };
    async function guest(): Promise<GuestData> {
      const repo = await withTimeout(repository());
      const data = await withTimeout(repo.guest(id));
      done();
      let source = data.invitation.avatarData;
      try {
        if (data.hasAvatar) source = await withTimeout(repo.avatar(id), 12000);
        if (source) await preloadImage(source);
      } catch {
        source = ''; // Use the original placeholder if an avatar is missing or corrupt.
      }
      const greeting = greetingAsset(data.invitation.greetingLine);
      if (greeting) await preloadImage(asset(greeting)).catch(() => {});
      done();
      return { ...data, invitation: { ...data.invitation, avatarData: source } };
    }
    const images = artwork.map((name) => preloadImage(asset(name)).then(done));
    const fonts = fontFaces.map(async (face) => {
      try {
        if (document.fonts) await withTimeout(document.fonts.load(face, fontSample), 10000);
      } catch { /* The CSS fallback remains usable if a font cannot load. */ }
      done();
    });
    void Promise.all([guest(), Promise.all(images), Promise.all(fonts)]).then(
      ([data]) => {
        if (!live) return;
        // Briefly show 100% after resources are ready; never delay a failed load.
        readyTimer = setTimeout(() => { if (live) setResult({ data }); }, 280);
      },
      (error: unknown) => {
        failed = true;
        if (live) setResult({ error: errorReason(error) });
      },
    );
    return () => { live = false; clearTimeout(readyTimer); };
  }, [id]);

  if (result?.error === 'missing' || result?.error === 'denied') {
    return <GuestNotice title="Thiệp này không còn khả dụng" message="Thiệp có thể chưa được mở, đã bị thu hồi hoặc đường dẫn không tồn tại. Bạn có thể hỏi Thảo để nhận lại thiệp." />;
  }
  if (result?.error) {
    return <GuestNotice title={result.error === 'offline' ? 'Chưa kết nối được' : 'Chưa mở được thiệp'} message="Kiểm tra kết nối hoặc thử lại. Một số tài nguyên có thể chưa tải được." retry={retry} />;
  }
  if (opened && result?.data) {
    return <><InvitationCard {...result.data} demo={isLocalDemo()} /><AudioSettings /></>;
  }
  return <><OpeningExperience progress={progress} invitation={result?.data?.invitation} hostName={result?.data?.event.hostName} demo={isLocalDemo()} onOpen={() => { window.scrollTo(0, 0); setOpened(true); }} />{result?.data && <AudioSettings />}</>;
}

export function GuestPage() {
  const query = new URLSearchParams(location.search);
  const rawId = query.get('id') ?? query.get('i');
  const id = rawId === null ? (isLocalDemo() ? 'demo' : '') : expandInvitationId(rawId);
  const valid = INVITATION_ID.test(id) || (id === 'demo' && isLocalDemo());
  const [attempt, setAttempt] = useState(0);
  if (rawId === null && !id) return <GuestNotice title="Thiệp mời của Phương Thảo" message="Mở đường dẫn riêng mà Thảo đã gửi để xem thiệp." />;
  if (!valid) return <GuestNotice title="Đường dẫn thiệp không hợp lệ" message="Kiểm tra lại đường dẫn hoặc xin Thảo gửi lại thiệp." />;
  return <AudioProvider key={`${id}:${attempt}`}><GuestExperience id={id} retry={() => setAttempt((value) => value + 1)} /></AudioProvider>;
}
