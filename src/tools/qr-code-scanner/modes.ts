import type { FileMode } from '../../shared/file-tool/types.ts';
import { InputError } from '../../shared/quick-tool/types.ts';
import { each, imageTypes, loadImage, scaled } from '../../shared/image/files.ts';

export const modes: readonly FileMode[] = [
  { id: 'qr-code-scanner', accept: imageTypes, max: 50, hint: ['A photo or screenshot with a QR code. You can also paste one. It never leaves your browser.', 'Ảnh chụp hoặc ảnh màn hình có mã QR. Bạn cũng có thể dán ảnh. Ảnh không rời khỏi trình duyệt.'], fields: [], async run(files, _, context) {
    const { default: jsQR } = await import('jsqr'), found = await each(files, context, async (file) => {
      const image = await loadImage(file), longest = Math.max(image.naturalWidth, image.naturalHeight);
      // Large photos read better when shrunk; small codes read better when enlarged.
      for (const target of [Math.min(longest, 1000), 1800, 600, 350, longest * 2]) {
        if (target > 4000) continue;
        const scale = target / longest, canvas = scaled(image, image.naturalWidth * scale, image.naturalHeight * scale, 'fill', '#ffffff'), code = jsQR(canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
        if (code) return code.data;
        context.check();
      }
    });
    if (files.length === 1) {
      if (found[0] === undefined) throw new InputError('No QR code found. Crop closer to the code or use a sharper picture.', 'Không tìm thấy mã QR. Hãy cắt sát mã hơn hoặc dùng ảnh rõ hơn.');
      return { text: found[0], note: /^https?:/i.test(found[0]) ? ['This is a link. Check the address before you open it.', 'Đây là một liên kết. Hãy kiểm tra địa chỉ trước khi mở.'] : undefined };
    }
    return { table: { head: [['File', 'Tệp'], ['Content', 'Nội dung']], rows: found.map((text, index) => [files[index].name, text ?? context.t(['No code found', 'Không tìm thấy mã'])]) } };
  } },
];
