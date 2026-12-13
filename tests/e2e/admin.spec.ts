import { expect, test } from '@playwright/test';

test('event settings, reusable schedule and bulk apply keep both guest URLs stable', async ({
  page,
}, info) => {
  test.skip(
    info.project.name !== 'chromium',
    'The local admin directory is also covered end to end by the Firebase suite',
  );
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/#/admin');
  await page.getByRole('button', { name: 'Mở bản quản trị thử' }).click();
  await page.getByRole('button', { name: 'Sự kiện', exact: true }).click();
  await page.getByLabel('Địa điểm', { exact: true }).fill('Tòa Alpha, Đại học FPT Hà Nội');
  await page.getByRole('button', { name: 'Lưu sự kiện', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã lưu thông tin sự kiện');
  await page.getByRole('button', { name: 'Mẫu lịch trình', exact: true }).click();
  await page.getByLabel('Tên mẫu', { exact: true }).fill('Lịch chụp ảnh');
  await page.getByRole('button', { name: 'Thêm mốc' }).click();
  await page.getByLabel('Nội dung mốc 1').fill('Chụp ảnh ở sảnh');
  await page.getByRole('button', { name: 'Lưu mẫu', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Đã lưu mẫu lịch trình');
  const links: string[] = [];
  for (const name of ['Quỳnh A', 'Vũ B']) {
    await page.getByRole('button', { name: 'Khách mời', exact: true }).click();
    await page.getByRole('button', { name: 'Tạo thiệp', exact: true }).click();
    await page.getByLabel('Họ tên', { exact: true }).fill(name);
    await page.getByRole('button', { name: 'Xuất bản thiệp', exact: true }).click();
    const link = page.getByLabel('Đường dẫn thiệp', { exact: true });
    await expect(link).toHaveValue(/id=[0-9a-f]{40}$/);
    links.push(await link.inputValue());
  }
  await page.getByRole('button', { name: 'Khách mời', exact: true }).click();
  await page.getByRole('checkbox', { name: 'Chọn Quỳnh A' }).check();
  await page.getByRole('checkbox', { name: 'Chọn Vũ B' }).check();
  await page.getByLabel('Áp dụng mẫu cho 2 thiệp').selectOption({ label: 'Lịch chụp ảnh' });
  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Áp dụng hàng loạt' }).click();
  await expect(page.getByRole('status')).toContainText('Đã áp dụng mẫu lịch trình');
  await page.screenshot({ path: '.qa/screens/admin-1366.png', fullPage: true, animations: 'disabled' });
  for (const url of links) {
    await page.goto(url);
    await expect(page.getByText('Chụp ảnh ở sảnh')).toBeVisible();
    await expect(
      page.getByText('Tòa Alpha, Đại học FPT Hà Nội', { exact: false }).first(),
    ).toBeAttached();
  }
});
