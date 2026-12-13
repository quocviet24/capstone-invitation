import { useRef, useState } from 'react';
import { Avatar } from '../invitation/InvitationCard';
import { cropAvatar, prepareAvatar } from './avatar';
import { Field } from './fields';
import styles from './admin.module.css';

export function AvatarEditor({
  source,
  update,
  setWorking,
}: {
  source: string;
  update: (value: string) => void;
  setWorking: (value: boolean) => void;
}) {
  const [image, setImage] = useState<HTMLImageElement>();
  const [zoom, setZoom] = useState(1);
  const [x, setX] = useState(50);
  const [y, setY] = useState(50);
  const [error, setError] = useState('');
  const [working, setBusy] = useState(false);
  const sequence = useRef(0);
  async function select(file?: File) {
    if (!file) return;
    const request = ++sequence.current;
    setError('');
    setImage(undefined);
    setBusy(true);
    setWorking(true);
    try {
      const decoded = await prepareAvatar(file);
      if (request !== sequence.current) return;
      update(cropAvatar(decoded, 1, 50, 50));
      setImage(decoded);
      setZoom(1);
      setX(50);
      setY(50);
    } catch (error) {
      if (request === sequence.current)
        setError(
          error instanceof Error && error.name === 'Error'
            ? error.message
            : 'Không đọc được ảnh đã chọn.',
        );
    } finally {
      if (request === sequence.current) {
        setBusy(false);
        setWorking(false);
      }
    }
  }
  function adjust(nextZoom: number, nextX: number, nextY: number) {
    if (!image) return;
    setZoom(nextZoom);
    setX(nextX);
    setY(nextY);
    try {
      update(cropAvatar(image, nextZoom, nextX, nextY));
      setError('');
    } catch {
      setError('Không thể lưu vùng cắt này. Hãy giảm độ phóng đại.');
    }
  }
  return (
    <div className={styles.avatarEditor}>
      <Avatar className={styles.avatar} source={source} />
      <div>
        <Field label="Ảnh đại diện">
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={working}
            onChange={(event) => {
              void select(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </Field>
        {working && <p role="status">Đang xử lý ảnh…</p>}
        {source && (
          <button
            type="button"
            disabled={working}
            onClick={() => {
              update('');
              setImage(undefined);
              setError('');
            }}
          >
            Xóa ảnh
          </button>
        )}
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </div>
      {image && (
        <div className={styles.crop}>
          <Field label="Phóng to">
            <input
              type="range"
              min="1"
              max="3"
              step=".05"
              value={zoom}
              onChange={(event) => adjust(Number(event.target.value), x, y)}
            />
          </Field>
          <Field label="Ngang">
            <input
              type="range"
              min="0"
              max="100"
              value={x}
              onChange={(event) => adjust(zoom, Number(event.target.value), y)}
            />
          </Field>
          <Field label="Dọc">
            <input
              type="range"
              min="0"
              max="100"
              value={y}
              onChange={(event) => adjust(zoom, x, Number(event.target.value))}
            />
          </Field>
        </div>
      )}
    </div>
  );
}
