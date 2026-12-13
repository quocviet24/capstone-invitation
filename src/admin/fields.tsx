import { useEffect, useId, type ReactNode } from 'react';
import { MAX_SCHEDULE, moveSchedule, type ScheduleItem } from '../domain';
import styles from './admin.module.css';

export function Field({
  label,
  children,
  wide = false,
}: {
  label: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <label className={wide ? styles.field + ' ' + styles.wide : styles.field}>
      <span>{label}</span>
      {children}
    </label>
  );
}

export function useUnsaved(dirty: boolean, onDirty: (dirty: boolean) => void) {
  useEffect(() => {
    onDirty(dirty);
    if (!dirty) return;
    const confirm = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', confirm);
    return () => window.removeEventListener('beforeunload', confirm);
  }, [dirty, onDirty]);
}

export function ScheduleEditor({
  items,
  update,
}: {
  items: ScheduleItem[];
  update: (items: ScheduleItem[]) => void;
}) {
  const name = useId();
  const edit = (index: number, field: 'start' | 'end' | 'label', value: string) =>
    update(items.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  return (
    <section className={styles.scheduleEditor} aria-labelledby={name}>
      <h3 id={name}>Lịch trình</h3>
      <ol>
        {items.map((item, index) => (
          <li key={item.id}>
            <Field label={'Bắt đầu mốc ' + (index + 1)}>
              <input
                type="time"
                value={item.start}
                required
                onChange={(event) => edit(index, 'start', event.target.value)}
              />
            </Field>
            <Field label={'Kết thúc mốc ' + (index + 1)}>
              <input
                type="time"
                value={item.end}
                required
                onChange={(event) => edit(index, 'end', event.target.value)}
              />
            </Field>
            <Field label={'Nội dung mốc ' + (index + 1)} wide>
              <input
                required
                maxLength={300}
                value={item.label}
                onChange={(event) => edit(index, 'label', event.target.value)}
              />
            </Field>
            <div className={styles.actions}>
              <button
                type="button"
                aria-label={'Đưa mốc ' + (index + 1) + ' lên'}
                disabled={!index}
                onClick={() => update(moveSchedule(items, index, -1))}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={'Đưa mốc ' + (index + 1) + ' xuống'}
                disabled={index === items.length - 1}
                onClick={() => update(moveSchedule(items, index, 1))}
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => update(items.filter((entry) => entry.id !== item.id))}
              >
                Xóa mốc
              </button>
            </div>
          </li>
        ))}
      </ol>
      {!items.length && <p>Thiệp sẽ ẩn lịch trình nếu chưa có mốc thời gian.</p>}
      <button
        type="button"
        disabled={items.length >= MAX_SCHEDULE}
        onClick={() =>
          update([...items, { id: crypto.randomUUID(), start: '09:00', end: '09:15', label: '' }])
        }
      >
        Thêm mốc
      </button>
    </section>
  );
}
