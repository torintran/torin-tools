const version = (text: string, pattern: RegExp) => pattern.exec(text)?.[1]?.replaceAll('_', '.');
/** Checked in order: most browsers also claim to be Chrome or Safari. */
const browsers: readonly (readonly [name: string, pattern: RegExp])[] = [
  ['Edge', /Edg(?:e|A|iOS)?\/([\d.]+)/], ['Opera', /(?:OPR|Opera)\/([\d.]+)/], ['Samsung Internet', /SamsungBrowser\/([\d.]+)/], ['Cốc Cốc', /coc_coc_browser\/([\d.]+)/], ['Vivaldi', /Vivaldi\/([\d.]+)/], ['Yandex Browser', /YaBrowser\/([\d.]+)/], ['UC Browser', /UCBrowser\/([\d.]+)/],
  ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/], ['Chrome', /(?:HeadlessChrome|Chrome|CriOS)\/([\d.]+)/], ['Safari', /Version\/([\d.]+).*Safari\//], ['Internet Explorer', /(?:MSIE |Trident\/.*rv:)([\d.]+)/], ['curl', /^curl\/([\d.]+)/],
];
const systems: readonly (readonly [name: string, test: RegExp, version?: RegExp])[] = [
  ['Windows Phone', /Windows Phone/, /Windows Phone (?:OS )?([\d.]+)/], ['Windows', /Windows/, /Windows NT ([\d.]+)/], ['iPadOS', /iPad/, /OS ([\d_]+)/], ['iOS', /iPhone|iPod/, /OS ([\d_]+)/], ['Android', /Android/, /Android ([\d.]+)/], ['ChromeOS', /CrOS/], ['macOS', /Mac OS X|Macintosh/, /Mac OS X ([\d_.]+)/], ['Linux', /Linux|X11/],
];
export function parseUserAgent(text: string) {
  const browser = browsers.find(([, pattern]) => pattern.test(text)), system = systems.find(([, test]) => test.test(text));
  const bot = /([\w.-]*(?:bot|crawler|spider|slurp)[\w.-]*)|facebookexternalhit|HeadlessChrome/i.exec(text)?.[0];
  const engine = /Trident\//.test(text) ? 'Trident' : /Gecko\/\d/.test(text) ? 'Gecko' : /(?:iPhone|iPad)/.test(text) || (/AppleWebKit/.test(text) && !/Chrome\//.test(text)) ? 'WebKit' : /AppleWebKit/.test(text) ? 'Blink' : undefined;
  const windows: Record<string, string> = { '10.0': '10 / 11', '6.3': '8.1', '6.2': '8', '6.1': '7' };
  const osVersion = system?.[2] && version(text, system[2]);
  return { browser: browser?.[0], browserVersion: browser && version(text, browser[1]), system: system?.[0], systemVersion: system?.[0] === 'Windows' && osVersion ? windows[osVersion] ?? osVersion : osVersion, engine, bot,
    device: bot ? 'bot' : /iPad|Tablet|Android(?!.*Mobile)/.test(text) ? 'tablet' : /Mobi|iPhone|iPod/.test(text) ? 'phone' : 'computer' };
}
