import { number } from '../../shared/quick-tool/fields.ts';
import { InputError, type Field, type Mode } from '../../shared/quick-tool/types.ts';
import { formatClock, parseDuration } from '../date-difference-calculator/modes.ts';

const system: Field = { id: 'system', kind: 'select', label: ['Units', 'Đơn vị'], options: [['metric', ['Metric (kg, cm)', 'Hệ mét (kg, cm)']], ['imperial', ['Imperial (lb, in)', 'Hệ Anh (lb, in)']]] };
const weight = number('weight', ['Weight (kg or lb)', 'Cân nặng (kg hoặc lb)'], '68', { min: 1, max: 2000 });
const height = number('height', ['Height (cm or in)', 'Chiều cao (cm hoặc in)'], '172', { min: 10, max: 300 });
const metric = (values: Readonly<Record<string, string>>) => values.system === 'imperial' ? { kg: Number(values.weight) * 0.45359237, cm: Number(values.height) * 2.54 } : { kg: Number(values.weight), cm: Number(values.height) };
/** WHO adult classes. */
export const bmiClass = (bmi: number) => bmi < 18.5 ? ['Underweight', 'Thiếu cân'] as const : bmi < 25 ? ['Normal', 'Bình thường'] as const : bmi < 30 ? ['Overweight', 'Thừa cân'] as const : ['Obese', 'Béo phì'] as const;

export const modes: readonly Mode[] = [
  { id: 'bmi-calculator', fields: [system, weight, height], run: (values, { num, t }) => {
    const { kg, cm } = metric(values), bmi = kg / (cm / 100) ** 2, imperial = values.system === 'imperial';
    const at = (value: number) => num(value * (cm / 100) ** 2 / (imperial ? 0.45359237 : 1), 1);
    return { rows: [['BMI', num(bmi, 1)], [['WHO class', 'Phân loại WHO'], t(bmiClass(Math.round(bmi * 10) / 10))], [['Normal weight for this height', 'Cân nặng bình thường với chiều cao này'], `${at(18.5)}–${at(24.9)} ${imperial ? 'lb' : 'kg'}`]], note: ['For adults only. BMI does not tell muscle from fat and is not a diagnosis.', 'Chỉ dành cho người lớn. BMI không phân biệt cơ và mỡ, không thay thế chẩn đoán.'] };
  } },
  { id: 'calorie-calculator', fields: [system, weight, height, number('age', ['Age', 'Tuổi'], '30', { min: 15, max: 120 }), { id: 'sex', kind: 'select', label: ['Sex (formula uses it)', 'Giới tính (theo công thức)'], options: [['female', ['Female', 'Nữ']], ['male', ['Male', 'Nam']]] },
    { id: 'activity', kind: 'select', label: ['Activity', 'Mức vận động'], options: [['1.2', ['Little or no exercise', 'Ít hoặc không vận động']], ['1.375', ['Light, 1–3 days a week', 'Nhẹ, 1–3 ngày/tuần']], ['1.55', ['Moderate, 3–5 days a week', 'Vừa, 3–5 ngày/tuần']], ['1.725', ['Hard, 6–7 days a week', 'Nhiều, 6–7 ngày/tuần']], ['1.9', ['Very hard or physical job', 'Rất nhiều hoặc lao động nặng']]] }],
  run: (values, { num }) => {
    const { kg, cm } = metric(values), rest = 10 * kg + 6.25 * cm - 5 * Number(values.age) + (values.sex === 'male' ? 5 : -161), daily = rest * Number(values.activity);
    return { rows: [[['Calories to keep your weight', 'Calo để giữ cân'], num(daily, 0) + ' kcal'], [['Calories at rest (BMR)', 'Calo khi nghỉ (BMR)'], num(rest, 0) + ' kcal']], note: ['A Mifflin–St Jeor estimate for adults. Ask a doctor or dietitian before a big change in diet.', 'Ước tính theo Mifflin–St Jeor cho người lớn. Hãy hỏi bác sĩ trước khi thay đổi lớn chế độ ăn.'] };
  } },
  { id: 'running-pace-calculator', fields: [number('distance', ['Distance', 'Quãng đường'], '10', { min: 0.01, max: 10_000 }), { id: 'unit', kind: 'select', label: ['Unit', 'Đơn vị'], options: [['km', ['Kilometres', 'Kilômét']], ['mi', ['Miles', 'Dặm']]] }, { id: 'time', kind: 'text', label: ['Time (h:mm:ss or mm:ss)', 'Thời gian (h:mm:ss hoặc mm:ss)'], example: '52:30' }],
    run: (values, { num }) => {
      const seconds = parseDuration(values.time), km = Number(values.distance) * (values.unit === 'mi' ? 1.609344 : 1);
      if (seconds <= 0) throw new InputError('The time must be more than 0.', 'Thời gian phải lớn hơn 0.');
      const clock = (value: number) => formatClock(value).replace(/^0:0?/, '');
      return { rows: [[['Pace per km', 'Pace mỗi km'], clock(seconds / km) + ' /km'], [['Pace per mile', 'Pace mỗi dặm'], clock(seconds / km * 1.609344) + ' /mi'], [['Speed', 'Tốc độ'], num(km / seconds * 3600, 2) + ' km/h'], ['5 km', clock(seconds * (5 / km) ** 1.06)], ['10 km', clock(seconds * (10 / km) ** 1.06)], [['Half marathon', 'Bán marathon'], clock(seconds * (21.0975 / km) ** 1.06)], ['Marathon', clock(seconds * (42.195 / km) ** 1.06)]], note: ['Race times are predictions with Riegel’s formula.', 'Thời gian các cự ly là dự đoán theo công thức Riegel.'] };
    } },
];
