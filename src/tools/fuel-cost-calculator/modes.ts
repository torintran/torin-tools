import { number, setting } from '../../shared/quick-tool/fields.ts';
import { InputError, type Field, type Mode } from '../../shared/quick-tool/types.ts';

const more = { min: 0, max: 1e9 };
const economy: Field = { id: 'unit', kind: 'select', label: ['Units', 'Đơn vị'], options: [['l100', ['L/100 km, km, price per litre', 'L/100 km, km, giá mỗi lít']], ['kml', ['km/L, km, price per litre', 'km/L, km, giá mỗi lít']], ['mpg', ['mpg (US), miles, price per gallon', 'mpg (Mỹ), dặm, giá mỗi gallon']]] };

export const modes: readonly Mode[] = [
  { id: 'fuel-cost-calculator', fields: [economy, number('distance', ['Distance', 'Quãng đường'], '320', more), number('economy', ['Fuel economy', 'Mức tiêu thụ'], '6.5', more), number('price', ['Fuel price', 'Giá nhiên liệu'], '1.75', more), setting('people', ['People sharing', 'Số người chia'], '1', { min: 1, max: 1000 })], run: (values, { money, num }) => {
    const distance = Number(values.distance), rate = Number(values.economy);
    if (!rate) throw new InputError('Fuel economy must be more than 0.', 'Mức tiêu thụ phải lớn hơn 0.');
    const fuel = values.unit === 'l100' ? distance * rate / 100 : distance / rate, cost = fuel * Number(values.price), people = Math.floor(Number(values.people));
    return { rows: [[['Trip cost', 'Chi phí chuyến đi'], money(cost)], [['Fuel needed', 'Nhiên liệu cần'], num(fuel, 2) + (values.unit === 'mpg' ? ' gal' : ' L')], ...(people > 1 ? [[['Each person', 'Mỗi người'], money(cost / people)] as const] : []), [values.unit === 'mpg' ? ['Cost per mile', 'Chi phí mỗi dặm'] : ['Cost per km', 'Chi phí mỗi km'], distance ? num(cost / distance, 3) : '–']] };
  } },
  { id: 'electricity-cost-calculator', fields: [number('watts', ['Power', 'Công suất'], '1200', { ...more, unit: 'W' }), number('hours', ['Hours used per day', 'Số giờ dùng mỗi ngày'], '3', { min: 0, max: 24 }), number('price', ['Price per kWh', 'Giá mỗi kWh'], '0.18', more), setting('devices', ['Devices', 'Số thiết bị'], '1', { min: 1, max: 100_000 })], run: (values, { money, num }) => {
    const daily = Number(values.watts) / 1000 * Number(values.hours) * Math.floor(Number(values.devices)), price = Number(values.price);
    return { rows: [[['Cost per month', 'Chi phí mỗi tháng'], money(daily * price * 365.25 / 12)], [['Cost per day', 'Chi phí mỗi ngày'], money(daily * price)], [['Cost per year', 'Chi phí mỗi năm'], money(daily * price * 365.25)], [['Energy per month', 'Điện năng mỗi tháng'], num(daily * 365.25 / 12, 1) + ' kWh']], note: ['Uses one flat price; tiered tariffs will differ.', 'Tính theo một giá cố định; biểu giá bậc thang sẽ khác.'] };
  } },
];
