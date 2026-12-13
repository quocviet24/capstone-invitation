import { useEffect, useMemo, useRef, useState } from 'react';
import { useInView } from 'motion/react';
import {
  dateTimeLabel,
  exportCsv,
  invitationUrl,
  statusLabel,
  type InvitationInput,
  type InvitationSummary,
  type Status,
} from '../domain';
import { Avatar } from '../invitation/InvitationCard';
import type { DashboardData, Repository } from '../services/repository';
import { Field } from './fields';
import { copyLink } from './InvitationEditor';
import styles from './admin.module.css';

const pageSize = 12;
const normalize = (value: string) =>
  value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
const toInput = (
  {
    eventId,
    guestName,
    displayName,
    greetingLine,
    invitationMessage,
    schedule,
    closingMessage,
    dressCode,
    rsvpPrompt,
    active,
    published,
  }: InvitationSummary,
  avatarData: string,
): InvitationInput => ({
  eventId,
  guestName,
  displayName,
  avatarData,
  greetingLine,
  invitationMessage,
  schedule,
  closingMessage,
  dressCode,
  rsvpPrompt,
  active,
  published,
});

function DirectoryAvatar({ item, repo }: { item: InvitationSummary; repo: Repository }) {
  const ref = useRef<HTMLSpanElement>(null);
  const visible = useInView(ref, { once: true, margin: '80px' });
  const { id, hasAvatar, updatedAt } = item;
  const [source, setSource] = useState<{ updatedAt: number; data: string }>();
  useEffect(() => {
    if (!visible || !hasAvatar) return;
    let live = true;
    void repo.avatar(id).then(
      (data) => {
        if (live) setSource({ updatedAt, data });
      },
      () => {
        if (live) setSource(undefined);
      },
    );
    return () => {
      live = false;
    };
  }, [hasAvatar, id, repo, updatedAt, visible]);
  return (
    <span ref={ref}>
      <Avatar
        source={hasAvatar && source?.updatedAt === updatedAt ? source.data : undefined}
        className={styles.listAvatar}
      />
    </span>
  );
}

export function Directory({
  data,
  responsesOnly,
  repo,
  refresh,
  create,
  edit,
}: {
  data: DashboardData;
  responsesOnly: boolean;
  repo: Repository;
  refresh: () => Promise<void>;
  create: () => void;
  edit: (id: string | undefined, input: InvitationInput) => void;
}) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [visibility, setVisibility] = useState('');
  const [sort, setSort] = useState('created');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<string[]>([]);
  const [template, setTemplate] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const responseById = useMemo(
    () => new Map(data.responses.map((response) => [response.invitationId, response])),
    [data.responses],
  );
  const text = normalize(query.trim());
  const visible = data.invitations
    .filter((item) => {
      const response = responseById.get(item.id);
      return (
        (!responsesOnly || response) &&
        (!status || status === (response?.status ?? 'pending')) &&
        (!visibility ||
          visibility === (item.published ? (item.active ? 'live' : 'revoked') : 'draft')) &&
        normalize([item.guestName, item.displayName, response?.wish ?? ''].join(' ')).includes(text)
      );
    })
    .sort((a, b) =>
      sort === 'name'
        ? a.guestName.localeCompare(b.guestName, 'vi')
        : sort === 'response'
          ? (responseById.get(b.id)?.updatedAt ?? 0) - (responseById.get(a.id)?.updatedAt ?? 0)
          : b.createdAt - a.createdAt,
    );
  const lastPage = Math.max(0, Math.ceil(visible.length / pageSize) - 1);
  const currentPage = Math.min(page, lastPage);
  const displayed = visible.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const selectedIds = selected.filter((id) => data.invitations.some((item) => item.id === id));
  const count = (status: Status) => data.responses.filter((item) => item.status === status).length;
  const stats = [
    ['Thiệp đã tạo', data.invitations.length],
    ['Tham dự', count('attending')],
    ['Không tham dự', count('not_attending')],
    ['Chưa chắc', count('maybe')],
    ['Chưa phản hồi', data.invitations.filter((item) => !responseById.has(item.id)).length],
    ['Lời chúc', data.responses.filter((item) => item.wish).length],
  ] as const;

  async function action(work: () => Promise<unknown>, success: string, failure: string, reload = true) {
    if (busy) return;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await work();
      if (reload) await refresh();
      setNotice(success);
    } catch {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }
  function download() {
    const link = document.createElement('a');
    const url = URL.createObjectURL(
      new Blob([exportCsv(visible, responseById)], { type: 'text/csv;charset=utf-8' }),
    );
    link.href = url;
    link.download = 'phan-hoi-capstone.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function openEditor(item: InvitationSummary, duplicate: boolean) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const source = item.hasAvatar ? await repo.avatar(item.id) : '';
      const input = toInput(item, source);
      if (duplicate) {
        edit(undefined, {
          ...input,
          guestName: item.guestName.slice(0, 105) + ' – Bản sao',
          published: false,
          active: true,
        });
      } else {
        edit(item.id, input);
      }
    } catch {
      setError('Chưa tải được ảnh đại diện. Hãy kiểm tra kết nối rồi mở lại thiệp.');
    } finally {
      setBusy(false);
    }
  }
  function apply() {
    const picked = data.templates.find((item) => item.id === template);
    if (
      !picked ||
      !selectedIds.length ||
      !confirm('Thay lịch trình của ' + selectedIds.length + ' thiệp đã chọn?')
    )
      return;
    void action(
      () => repo.applySchedule(selectedIds, picked.schedule),
      'Đã áp dụng mẫu lịch trình.',
      'Chưa áp dụng được mẫu lịch trình.',
    );
  }
  return (
    <section>
      {!responsesOnly && (
        <dl className={styles.stats}>
          {stats.map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className={styles.sectionHead}>
        <h2>{responsesOnly ? 'Phản hồi' : 'Danh sách khách mời'}</h2>
        {responsesOnly ? (
          <button onClick={download} disabled={!visible.length}>
            Xuất CSV
          </button>
        ) : (
          <button className={styles.primary} onClick={create}>
            Tạo thiệp
          </button>
        )}
      </div>
      <div className={styles.filters}>
        <Field label="Tìm theo tên hoặc lời chúc">
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
          />
        </Field>
        <Field label="RSVP">
          <select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(0);
            }}
          >
            <option value="">Tất cả phản hồi</option>
            {!responsesOnly && <option value="pending">Chưa phản hồi</option>}
            {Object.entries(statusLabel).map(([key, value]) => (
              <option key={key} value={key}>
                {value}
              </option>
            ))}
          </select>
        </Field>
        {!responsesOnly && (
          <Field label="Trạng thái thiệp">
            <select
              value={visibility}
              onChange={(event) => {
                setVisibility(event.target.value);
                setPage(0);
              }}
            >
              <option value="">Tất cả thiệp</option>
              <option value="live">Đang hoạt động</option>
              <option value="draft">Bản nháp</option>
              <option value="revoked">Đã thu hồi</option>
            </select>
          </Field>
        )}
        <Field label="Sắp xếp">
          <select
            value={sort}
            onChange={(event) => {
              setSort(event.target.value);
              setPage(0);
            }}
          >
            <option value="created">Mới tạo</option>
            <option value="name">Tên khách</option>
            <option value="response">Phản hồi mới</option>
          </select>
        </Field>
      </div>
      {!responsesOnly && selectedIds.length > 0 && (
        <div className={styles.templatePicker}>
          <Field label={'Áp dụng mẫu cho ' + selectedIds.length + ' thiệp'}>
            <select value={template} onChange={(event) => setTemplate(event.target.value)}>
              <option value="">Chọn mẫu</option>
              {data.templates.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>
          <button onClick={apply} disabled={!template || busy}>
            Áp dụng hàng loạt
          </button>
          <button onClick={() => setSelected([])} disabled={busy}>
            Bỏ chọn
          </button>
        </div>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {!visible.length && (
        <p className={styles.empty}>
          {data.invitations.length
            ? 'Không tìm thấy kết quả phù hợp.'
            : 'Chưa có thiệp. Tạo thiệp đầu tiên để bắt đầu.'}
        </p>
      )}
      {!!visible.length && (
        <div
          className={styles.tableWrap}
          role="region"
          aria-label={responsesOnly ? 'Bảng phản hồi' : 'Bảng khách mời'}
          tabIndex={0}
        >
          <table className={styles.table}>
            <thead>
              <tr>
                {!responsesOnly && <th scope="col">Chọn</th>}
                <th scope="col">Khách mời</th>
                {!responsesOnly && <th scope="col">Thiệp</th>}
                <th scope="col">RSVP</th>
                <th scope="col">Lời chúc</th>
                <th scope="col">Thời gian</th>
                {!responsesOnly && <th scope="col">Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {displayed.map((item) => {
                const response = responseById.get(item.id);
                return (
                  <tr key={item.id}>
                    {!responsesOnly && (
                      <td>
                        <input
                          type="checkbox"
                          checked={selected.includes(item.id)}
                          aria-label={'Chọn ' + item.guestName}
                          onChange={(event) =>
                            setSelected(
                              event.target.checked
                                ? [...selected, item.id]
                                : selected.filter((id) => id !== item.id),
                            )
                          }
                        />
                      </td>
                    )}
                    <th scope="row">
                      <div className={styles.guest}>
                        <DirectoryAvatar item={item} repo={repo} />
                        <div>
                          {item.guestName}
                          {item.displayName && <small>{item.displayName}</small>}
                        </div>
                      </div>
                    </th>
                    {!responsesOnly && (
                      <td>
                        {item.published ? (item.active ? 'Đang hoạt động' : 'Đã thu hồi') : 'Bản nháp'}
                      </td>
                    )}
                    <td>{response ? statusLabel[response.status] : 'Chưa phản hồi'}</td>
                    <td className={styles.wishCell}>{response?.wish || '—'}</td>
                    <td className={styles.dateCell}>
                      <small>Tạo {dateTimeLabel(item.createdAt)}</small>
                      <small>Sửa {dateTimeLabel(item.updatedAt)}</small>
                      {response && (
                        <>
                          <small>Gửi {dateTimeLabel(response.submittedAt)}</small>
                          <small>RSVP sửa {dateTimeLabel(response.updatedAt)}</small>
                        </>
                      )}
                    </td>
                    {!responsesOnly && (
                      <td>
                        <div className={styles.rowActions}>
                          <button disabled={busy} onClick={() => void openEditor(item, false)}>
                            Sửa / xem trước
                          </button>
                          <button disabled={busy} onClick={() => void openEditor(item, true)}>
                            Nhân bản
                          </button>
                          {item.published && (
                            <>
                              <button
                                disabled={busy}
                                onClick={() =>
                                  void action(
                                    () => copyLink(item.id),
                                    'Đã sao chép link.',
                                    'Không thể sao chép. Bạn có thể mở thiệp để lấy link.',
                                    false,
                                  )
                                }
                              >
                                Sao chép link
                              </button>
                              {item.active && (
                                <a
                                  className={styles.buttonLink}
                                  href={invitationUrl(item.id)}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  Mở thiệp
                                </a>
                              )}
                              <button
                                disabled={busy}
                                onClick={() =>
                                  void action(
                                    () => repo.setInvitationActive(item.id, !item.active),
                                    item.active ? 'Đã thu hồi thiệp.' : 'Đã kích hoạt lại thiệp.',
                                    'Chưa cập nhật được trạng thái.',
                                  )
                                }
                              >
                                {item.active ? 'Thu hồi' : 'Kích hoạt lại'}
                              </button>
                            </>
                          )}
                          <button
                            className={styles.danger}
                            disabled={busy}
                            onClick={() => {
                              if (
                                confirm('Xóa thiệp của ' + item.guestName + ' và phản hồi kèm theo?')
                              ) {
                                void action(
                                  () => repo.removeInvitation(item.id),
                                  'Đã xóa thiệp.',
                                  'Chưa xóa được thiệp.',
                                );
                              }
                            }}
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {lastPage > 0 && (
        <div className={styles.pagination}>
          <button disabled={!currentPage} onClick={() => setPage(currentPage - 1)}>
            Trang trước
          </button>
          <span>
            Trang {currentPage + 1}/{lastPage + 1}
          </span>
          <button disabled={currentPage === lastPage} onClick={() => setPage(currentPage + 1)}>
            Trang sau
          </button>
        </div>
      )}
    </section>
  );
}
