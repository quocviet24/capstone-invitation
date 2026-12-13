import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { defaultEvent, newInvitation } from '../../src/domain';

const sizes = [
  [360, 800],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1366, 768],
  [1920, 1080],
  [844, 390],
] as const;
for (const [width, height] of sizes) {
  test('Canva layout at ' + width + '×' + height, async ({ page }, info) => {
    await page.clock.setFixedTime(new Date('2026-12-12T02:09:54Z'));
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const sections = page.locator('main > section');
    await expect(sections).toHaveCount(3);
    await expect(page.getByRole('heading', { name: 'Cúc Zịt' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Chú mèo nằm trên cỏ' })).toBeVisible();
    await page.getByRole('img', { name: 'Chú mèo nằm trên cỏ' }).scrollIntoViewIfNeeded();
    await page.evaluate(async () => {
      for (const image of document.images) image.loading = 'eager';
      await document.fonts.ready;
      await Promise.all(Array.from(document.images, (image) => image.decode().catch(() => {})));
      window.scrollTo(0, 0);
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    expect(
      await page
        .locator('main img')
        .evaluateAll((images) =>
          images
            .filter((image) => !(image as HTMLImageElement).naturalWidth)
            .map((image) => (image as HTMLImageElement).src),
        ),
    ).toEqual([]);
    if (width === 390 || width === 1366) {
      await page.screenshot({
        path: '.qa/screens/' + info.project.name + '-' + width + '.png',
        fullPage: true,
        animations: 'disabled',
      });
    }
    if (width === 390 && info.project.name === 'chromium') {
      for (const index of [0, 1, 2])
        await sections
          .nth(index)
          .screenshot({ path: '.qa/screens/website-' + (index + 1) + '.png', animations: 'disabled' });
    }
  });
}

test('RSVP validates, preserves failure draft, saves a wish and reloads the edited choice', async ({
  page,
}) => {
  await page.goto('/');
  const wish = page.getByRole('textbox', { name: /gửi lời nhắn/i });
  const send = page.getByRole('button', { name: 'Gửi xác nhận', exact: true });
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);
  await send.click();
  await expect(page.getByRole('alert')).toContainText('Hãy chọn trạng thái');
  await wish.fill('Chúc Thảo bảo vệ tốt!\nGửi một bó hoa 🌷');
  await page.getByRole('radio', { name: 'Không tham dự', exact: true }).check();
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'capstone-local-v1') throw new DOMException('Test quota', 'QuotaExceededError');
      original.call(this, key, value);
    };
  });
  await send.click();
  await expect(page.getByRole('alert')).toContainText('Nội dung vẫn còn');
  await page.reload();
  await expect(wish).toHaveValue('Chúc Thảo bảo vệ tốt!\nGửi một bó hoa 🌷');
  await expect(page.getByRole('radio', { name: 'Không tham dự', exact: true })).toBeChecked();
  await send.click();
  await expect(
    page.getByText('Cảm ơn Cúc Zịt đã gửi phản hồi cho Thảo!', { exact: false }),
  ).toBeVisible();
  await page.getByRole('radio', { name: 'Chưa chắc', exact: true }).check();
  await send.click();
  await expect(page.getByRole('button', { name: 'Đã gửi xác nhận' })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Chưa chắc', exact: true })).toBeChecked();
  await expect(wish).toHaveValue('Chúc Thảo bảo vệ tốt!\nGửi một bó hoa 🌷');
});

test('dynamic invitation stretches, falls back after a bad avatar, and isolates guests', async ({
  page,
}) => {
  const id = 'a'.repeat(40);
  const short = 'b'.repeat(40);
  await page.addInitScript(
    ({ id, short, event, input }) => {
      const candidate = {
        ...input,
        id,
        displayName: 'Phạm Nguyễn Thị Phương Anh Bảo Ngọc Khánh Huyền',
        avatarData: 'data:image/webp;base64,ABCD',
        invitationMessage: 'Mời anh chị đến chung vui với Thảo. '.repeat(12),
        active: true,
        published: true,
        schedule: Array.from({ length: 24 }, (_, index) => ({
          id: 'm-' + index,
          start: '10:00',
          end: '10:20',
          label: 'Nội dung kiểm thử ' + index,
        })),
        createdAt: 1,
        updatedAt: 1,
      };
      localStorage.setItem(
        'capstone-local-v1',
        JSON.stringify({
          invitations: [
            candidate,
            {
              ...candidate,
              id: short,
              displayName: 'An',
              schedule: candidate.schedule.slice(0, 2),
              avatarData: '',
            },
          ],
          event,
          responses: [],
          templates: [],
        }),
      );
    },
    { id, short, event: defaultEvent, input: newInvitation(defaultEvent) },
  );
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/?id=' + id);
  await expect(page.getByRole('heading', { name: /Phạm Nguyễn/ })).toBeVisible();
  await expect(page.getByText('Nội dung kiểm thử 23')).toBeVisible();
  await expect(page.locator('main > section').nth(1).locator('img')).toHaveAttribute(
    'src',
    /avatar.webp$/,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  const longHeight = (await page.locator('main > section').nth(1).boundingBox())?.height ?? 0;
  await page.goto('/?id=' + short);
  await expect(page.getByRole('heading', { name: 'An', exact: true })).toBeVisible();
  await expect(page.getByText('Nội dung kiểm thử 23')).toHaveCount(0);
  expect((await page.locator('main > section').nth(1).boundingBox())?.height ?? longHeight).toBeLessThan(
    longHeight,
  );
  await page.goto('/?id=bad');
  await expect(page.getByRole('heading', { name: 'Đường dẫn thiệp không hợp lệ' })).toBeVisible();
});

test('guest accessibility scan', async ({ page }, info) => {
  test.skip(
    info.project.name !== 'chromium',
    'One axe scan is sufficient for this static semantic tree',
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Cúc Zịt' })).toBeVisible();
  const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
  expect(
    scan.violations.map(({ id, nodes }) => ({ id, nodes: nodes.map((node) => node.target) })),
  ).toEqual([]);
});
