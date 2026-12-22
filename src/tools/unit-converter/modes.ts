import type { L, Mode } from '../../shared/quick-tool/types.ts';

type Unit = readonly [symbol: string, name: L, factor: number];
/** Factors to the first unit of each group. Exact by definition (international yard and pound, US gallon, IEC prefixes) unless the spec says otherwise. */
const inch = 0.0254, pound = 0.45359237, gallon = 0.003785411784, imperialGallon = 0.00454609, gravity = 9.80665;
export const groups = {
  'length-converter': [['m', ['metre', 'mét'], 1], ['km', ['kilometre', 'kilômét'], 1000], ['cm', ['centimetre', 'xentimét'], 0.01], ['mm', ['millimetre', 'milimét'], 0.001], ['µm', ['micrometre', 'micrômét'], 1e-6], ['nm', ['nanometre', 'nanômét'], 1e-9], ['in', ['inch', 'inch'], inch], ['ft', ['foot', 'foot'], inch * 12], ['yd', ['yard', 'yard'], inch * 36], ['mi', ['mile', 'dặm Anh'], inch * 63360], ['nmi', ['nautical mile', 'hải lý'], 1852]],
  'weight-converter': [['kg', ['kilogram', 'kilôgam'], 1], ['g', ['gram', 'gam'], 0.001], ['mg', ['milligram', 'miligam'], 1e-6], ['t', ['tonne', 'tấn'], 1000], ['lb', ['pound', 'pound'], pound], ['oz', ['ounce', 'ounce'], pound / 16], ['st', ['stone', 'stone'], pound * 14], ['ton (US)', ['US ton', 'tấn Mỹ'], pound * 2000], ['ton (UK)', ['UK ton', 'tấn Anh'], pound * 2240], ['ct', ['carat', 'carat'], 0.0002]],
  'area-converter': [['m²', ['square metre', 'mét vuông'], 1], ['km²', ['square kilometre', 'kilômét vuông'], 1e6], ['cm²', ['square centimetre', 'xentimét vuông'], 1e-4], ['ha', ['hectare', 'héc-ta'], 1e4], ['ac', ['acre', 'mẫu Anh'], 4046.8564224], ['ft²', ['square foot', 'foot vuông'], 0.09290304], ['in²', ['square inch', 'inch vuông'], 0.00064516], ['yd²', ['square yard', 'yard vuông'], 0.83612736], ['mi²', ['square mile', 'dặm vuông'], 2589988.110336]],
  'volume-converter': [['L', ['litre', 'lít'], 1], ['mL', ['millilitre', 'mililít'], 0.001], ['m³', ['cubic metre', 'mét khối'], 1000], ['cm³', ['cubic centimetre', 'xentimét khối'], 0.001], ['gal (US)', ['US gallon', 'gallon Mỹ'], gallon * 1000], ['qt (US)', ['US quart', 'quart Mỹ'], gallon * 250], ['pt (US)', ['US pint', 'pint Mỹ'], gallon * 125], ['cup (US)', ['US cup', 'cốc Mỹ'], gallon * 62.5], ['fl oz (US)', ['US fluid ounce', 'ounce chất lỏng Mỹ'], gallon * 1000 / 128], ['tbsp (US)', ['US tablespoon', 'thìa canh Mỹ'], gallon * 1000 / 256], ['tsp (US)', ['US teaspoon', 'thìa cà phê Mỹ'], gallon * 1000 / 768], ['gal (UK)', ['imperial gallon', 'gallon Anh'], imperialGallon * 1000], ['pt (UK)', ['imperial pint', 'pint Anh'], imperialGallon * 125], ['ft³', ['cubic foot', 'foot khối'], 28.316846592], ['in³', ['cubic inch', 'inch khối'], 0.016387064]],
  'speed-converter': [['km/h', ['kilometres per hour', 'kilômét mỗi giờ'], 1], ['m/s', ['metres per second', 'mét mỗi giây'], 3.6], ['mph', ['miles per hour', 'dặm mỗi giờ'], 1.609344], ['kn', ['knot', 'hải lý mỗi giờ'], 1.852], ['ft/s', ['feet per second', 'foot mỗi giây'], 1.09728]],
  'data-size-converter': [['MB', ['megabyte (10⁶)', 'megabyte (10⁶)'], 1e6], ['B', ['byte', 'byte'], 1], ['bit', ['bit', 'bit'], 0.125], ['kB', ['kilobyte (10³)', 'kilobyte (10³)'], 1e3], ['GB', ['gigabyte (10⁹)', 'gigabyte (10⁹)'], 1e9], ['TB', ['terabyte (10¹²)', 'terabyte (10¹²)'], 1e12], ['PB', ['petabyte (10¹⁵)', 'petabyte (10¹⁵)'], 1e15], ['KiB', ['kibibyte (2¹⁰)', 'kibibyte (2¹⁰)'], 2 ** 10], ['MiB', ['mebibyte (2²⁰)', 'mebibyte (2²⁰)'], 2 ** 20], ['GiB', ['gibibyte (2³⁰)', 'gibibyte (2³⁰)'], 2 ** 30], ['TiB', ['tebibyte (2⁴⁰)', 'tebibyte (2⁴⁰)'], 2 ** 40], ['Mbit', ['megabit', 'megabit'], 125_000], ['Gbit', ['gigabit', 'gigabit'], 125_000_000]],
  'time-converter': [['h', ['hour', 'giờ'], 3600], ['min', ['minute', 'phút'], 60], ['s', ['second', 'giây'], 1], ['ms', ['millisecond', 'mili giây'], 0.001], ['µs', ['microsecond', 'micrô giây'], 1e-6], ['d', ['day', 'ngày'], 86400], ['wk', ['week', 'tuần'], 604800], ['mo', ['month (average)', 'tháng (trung bình)'], 2629746], ['yr', ['year (average)', 'năm (trung bình)'], 31556952]],
  'pressure-converter': [['bar', ['bar', 'bar'], 1e5], ['Pa', ['pascal', 'pascal'], 1], ['kPa', ['kilopascal', 'kilopascal'], 1000], ['MPa', ['megapascal', 'megapascal'], 1e6], ['atm', ['atmosphere', 'atmosphere'], 101325], ['psi', ['pound per square inch', 'pound trên inch vuông'], pound * gravity / inch ** 2], ['mmHg', ['millimetre of mercury', 'milimét thủy ngân'], 133.322387415], ['Torr', ['torr', 'torr'], 101325 / 760]],
  'energy-converter': [['kWh', ['kilowatt-hour', 'kilowatt giờ'], 3.6e6], ['J', ['joule', 'joule'], 1], ['kJ', ['kilojoule', 'kilojoule'], 1000], ['cal', ['calorie', 'calo'], 4.184], ['kcal', ['kilocalorie (food)', 'kilocalo (thực phẩm)'], 4184], ['Wh', ['watt-hour', 'watt giờ'], 3600], ['BTU', ['British thermal unit', 'đơn vị nhiệt Anh'], 1055.05585262], ['eV', ['electronvolt', 'electronvolt'], 1.602176634e-19], ['ft·lb', ['foot-pound', 'foot-pound'], pound * gravity * 0.3048]],
  'power-converter': [['kW', ['kilowatt', 'kilowatt'], 1000], ['W', ['watt', 'watt'], 1], ['MW', ['megawatt', 'megawatt'], 1e6], ['hp', ['horsepower (mechanical)', 'mã lực (cơ học)'], pound * gravity * 0.3048 * 550], ['PS', ['metric horsepower', 'mã lực (hệ mét)'], 75 * gravity], ['BTU/h', ['BTU per hour', 'BTU mỗi giờ'], 1055.05585262 / 3600]],
  'angle-converter': [['°', ['degree', 'độ'], 1], ['rad', ['radian', 'radian'], 180 / Math.PI], ['grad', ['gradian', 'gradian'], 0.9], ['′', ['arcminute', 'phút góc'], 1 / 60], ['″', ['arcsecond', 'giây góc'], 1 / 3600], ['turn', ['turn', 'vòng'], 360]],
} as const satisfies Record<string, readonly Unit[]>;
export type GroupId = keyof typeof groups;

/** Rounds away binary noise (0.1 + 0.2) by keeping 12 significant digits. */
export function convertUnit(value: number, from: string, to: string, group: GroupId) {
  const units: readonly Unit[] = groups[group];
  const factor = (symbol: string) => units.find(([item]) => item === symbol)![2];
  return Number((value * factor(from) / factor(to)).toPrecision(12));
}

const names: Record<GroupId, L> = {
  'length-converter': ['Length', 'Độ dài'], 'weight-converter': ['Weight', 'Khối lượng'], 'area-converter': ['Area', 'Diện tích'], 'volume-converter': ['Volume', 'Thể tích'], 'speed-converter': ['Speed', 'Tốc độ'], 'data-size-converter': ['Data size', 'Dung lượng dữ liệu'],
  'time-converter': ['Time', 'Thời gian'], 'pressure-converter': ['Pressure', 'Áp suất'], 'energy-converter': ['Energy', 'Năng lượng'], 'power-converter': ['Power', 'Công suất'], 'angle-converter': ['Angle', 'Góc'],
};
const ids = Object.keys(groups) as GroupId[];
const label = (symbol: string, name: L, group?: L): L => typeof name === 'string' ? name : [`${symbol} · ${name[0]}${group ? ' (' + group[0] + ')' : ''}`, `${symbol} · ${name[1]}${group ? ' (' + group[1] + ')' : ''}`];

function mode(id: string, group?: GroupId): Mode {
  const options = (group ? [group] : ids).flatMap((key) => groups[key].map(([symbol, name]) => [group ? symbol : key + '|' + symbol, label(symbol, name, group ? undefined : names[key])] as const));
  return { id, wide: true, fields: [{ id: 'value', kind: 'number', label: ['Value', 'Giá trị'], example: '10' }, { id: group ? 'from-' + group : 'unit', kind: 'select', label: ['From', 'Từ'], options }],
    run: (values, { num }) => {
      const [key, from] = group ? [group, values['from-' + group]] : values.unit.split('|') as [GroupId, string];
      return { rows: groups[key].filter(([symbol]) => symbol !== from).map(([symbol, name]) => [label(symbol, name), num(convertUnit(Number(values.value), from, symbol, key), 9)] as const) };
    } };
}
export const modes: readonly Mode[] = [mode('unit-converter'), ...ids.map((id) => mode(id, id))];
