import type { L, Mode, Row } from '../../shared/quick-tool/types.ts';
import { parseUserAgent } from './user-agent.ts';

const devices: Record<string, L> = { bot: ['Bot or script', 'Bot hoặc script'], tablet: ['Tablet', 'Máy tính bảng'], phone: ['Phone', 'Điện thoại'], computer: ['Computer', 'Máy tính'] };
const unknown: L = ['Unknown', 'Không rõ'];
const agentRows = (text: string, t: (label: L) => string): Row[] => {
  const found = parseUserAgent(text), name = (value?: string, version?: string) => value ? value + (version ? ' ' + version : '') : t(unknown);
  return [[['Browser', 'Trình duyệt'], name(found.browser, found.browserVersion)], [['System', 'Hệ điều hành'], name(found.system, found.systemVersion)], [['Device', 'Thiết bị'], t(devices[found.device]) + (found.bot ? ` (${found.bot})` : '')], [['Engine', 'Nhân'], found.engine ?? t(unknown)]];
};
export const modes: readonly Mode[] = [
  { id: 'browser-info', generate: true, textless: true, fields: [], run: (_values, { t }) => {
    const yes = (value: boolean) => t(value ? ['Yes', 'Có'] : ['No', 'Không']), view = globalThis.window, rows = agentRows(navigator.userAgent, t);
    if (view) {
      const media = (query: string) => view.matchMedia(query).matches;
      rows.push([['Window', 'Cửa sổ'], `${view.innerWidth} × ${view.innerHeight} px`], [['Screen', 'Màn hình'], `${view.screen.width} × ${view.screen.height} px`], [['Pixel ratio', 'Tỷ lệ điểm ảnh'], String(view.devicePixelRatio)], [['Color depth', 'Độ sâu màu'], view.screen.colorDepth + ' bit'], [['Prefers dark', 'Thích giao diện tối'], yes(media('(prefers-color-scheme: dark)'))], [['Prefers less motion', 'Thích ít chuyển động'], yes(media('(prefers-reduced-motion: reduce)'))], [['Touch points', 'Điểm chạm'], String(navigator.maxTouchPoints)], [['Online', 'Đang có mạng'], yes(navigator.onLine)], [['Cookies allowed', 'Cho phép cookie'], yes(navigator.cookieEnabled)]);
    }
    rows.push([['Language', 'Ngôn ngữ'], navigator.languages?.join(', ') ?? navigator.language], [['Time zone', 'Múi giờ'], Intl.DateTimeFormat().resolvedOptions().timeZone], [['CPU threads', 'Luồng CPU'], String(navigator.hardwareConcurrency)], ['User agent', navigator.userAgent]);
    return { rows, note: ['Every website you open can read this. It stays on this page.', 'Trang web nào bạn mở cũng đọc được các thông tin này. Chúng chỉ ở trên trang này.'] };
  } },
  { id: 'user-agent-parser', textless: true, fields: [{ id: 'agent', kind: 'area', label: 'User agent', placeholder: 'Mozilla/5.0 …', example: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1' }], run: (values, { t }) => ({ rows: agentRows(values.agent, t), note: ['A user agent can be faked. Windows 11 and new macOS versions report an older number.', 'User agent có thể bị giả. Windows 11 và macOS mới vẫn báo số phiên bản cũ.'] }) },
];
