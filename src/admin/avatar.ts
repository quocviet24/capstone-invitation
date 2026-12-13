import { avatarSchema } from '../schemas';

export const MAX_AVATAR_FILE = 12 * 1024 * 1024;
export const AVATAR_DISPLAY_PIXELS = 384;

export function cropBox(width: number, height: number, zoom: number, x: number, y: number) {
  if (width < 1 || height < 1 || zoom < 1) throw new Error('Ảnh không hợp lệ.');
  const size = Math.min(width, height) / zoom;
  return { size, x: ((width - size) * x) / 100, y: ((height - size) * y) / 100 };
}

export function prepareAvatar(file: File): Promise<HTMLImageElement> {
  if (file.size > MAX_AVATAR_FILE || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return Promise.reject(new Error('Chọn ảnh JPG, PNG hoặc WebP nhỏ hơn 12 MB.'));
  }
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.src = url;
  return image
    .decode()
    .then(() => {
      if (image.naturalWidth * image.naturalHeight > 60_000_000)
        throw new Error('Ảnh quá lớn. Hãy chọn ảnh có độ phân giải thấp hơn.');
      return image;
    })
    .finally(() => URL.revokeObjectURL(url));
}

export function cropAvatar(image: HTMLImageElement, zoom: number, x: number, y: number) {
  const source = cropBox(image.naturalWidth, image.naturalHeight, zoom, x, y);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Thiết bị không hỗ trợ cắt ảnh.');
  for (const pixels of [Math.min(Math.floor(source.size), AVATAR_DISPLAY_PIXELS), 320, 256]) {
    canvas.width = canvas.height = Math.max(1, Math.min(Math.floor(source.size), pixels));
    context.drawImage(
      image,
      source.x,
      source.y,
      source.size,
      source.size,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    for (const quality of [0.87, 0.76, 0.63]) {
      const webp = canvas.toDataURL('image/webp', quality);
      const data = webp.startsWith('data:image/webp;') ? webp : canvas.toDataURL('image/jpeg', quality);
      if (avatarSchema.safeParse(data).success) return data;
    }
  }
  throw new Error('Ảnh sau khi nén vẫn vượt giới hạn. Hãy chọn ảnh khác.');
}
