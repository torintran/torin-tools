import type { FileMode } from '../../shared/file-tool/types.ts';
import { check } from '../../shared/image/fields.ts';
import type { Field, Values } from '../../shared/quick-tool/types.ts';
import { randomBytes } from '../../shared/secure-random.ts';
import { openPdf, pdfFile, pdfStem, pdfTypes } from '../../shared/pdf/document.ts';

const secret = (id: string, label: Field['label'], hint?: Field['hint'], optional = false): Field => ({ id, kind: 'password', label, hint, optional });
const allowed = [check('print', ['Allow printing', 'Cho phép in'], true), check('copy', ['Allow copying text', 'Cho phép sao chép chữ'], true), check('edit', ['Allow changes', 'Cho phép chỉnh sửa'])];
function lock(document: Awaited<ReturnType<typeof openPdf>>, password: string, owner: string | undefined, values: Values) {
  // Without a separate owner password a random one is set, so the limits cannot be lifted with the one people get.
  document.encrypt({ userPassword: password, ownerPassword: owner || Array.from(randomBytes(24), (byte) => byte.toString(16).padStart(2, '0')).join(''), permissions: { printing: values.print === '1' ? 'highResolution' : false, copying: values.copy === '1', modifying: values.edit === '1', annotating: values.edit === '1', fillingForms: values.edit === '1', documentAssembly: values.edit === '1', contentAccessibility: true } });
}
export const modes: readonly FileMode[] = [
  { id: 'protect-pdf', accept: pdfTypes, action: ['Protect', 'Đặt mật khẩu'], fields: [secret('password', ['Password to open', 'Mật khẩu mở tệp']), secret('owner', ['Owner password', 'Mật khẩu chủ sở hữu'], ['Optional. Lifts the limits below', 'Không bắt buộc. Dùng để bỏ các giới hạn bên dưới'], true), ...allowed], async run([file], values) {
    const document = await openPdf(file);
    lock(document, values.password, values.owner, values);
    return { files: [await pdfFile(document, pdfStem(file) + '-protected')], note: ['AES-256. Nobody can open the file without the password, so keep it safe. Limits on printing and copying are only a request that some readers ignore.', 'AES-256. Không có mật khẩu thì không ai mở được tệp, hãy giữ cẩn thận. Giới hạn in và sao chép chỉ là yêu cầu, một số phần mềm bỏ qua.'] };
  } },
  { id: 'unlock-pdf', accept: pdfTypes, action: ['Unlock', 'Mở khóa'], fields: [secret('password', ['Password', 'Mật khẩu'], ['Leave blank if the file opens without one but limits printing or copying', 'Để trống nếu tệp mở được nhưng bị giới hạn in hoặc sao chép'], true)], async run([file], values) { return { files: [await pdfFile(await openPdf(file, values.password ?? ''), pdfStem(file) + '-unlocked')], note: ['Only unlock files that you are allowed to change. This tool does not guess passwords.', 'Chỉ mở khóa tệp bạn được phép chỉnh sửa. Công cụ không dò mật khẩu.'] }; } },
  { id: 'change-pdf-password', accept: pdfTypes, action: ['Change password', 'Đổi mật khẩu'], fields: [secret('password', ['Current password', 'Mật khẩu hiện tại']), secret('next', ['New password', 'Mật khẩu mới']), ...allowed], async run([file], values) {
    const document = await openPdf(file, values.password);
    lock(document, values.next, undefined, values);
    return { files: [await pdfFile(document, pdfStem(file) + '-protected')] };
  } },
];
