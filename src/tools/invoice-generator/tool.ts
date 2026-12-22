import { ReceiptText } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'invoice-generator',
  groupKey: 'groups.business',
  keywords: ['bill', 'billing', 'pdf', 'hóa đơn', 'báo giá', 'phiếu thu'],
  icon: ReceiptText,
  pages: [
    'quote-generator', 'receipt-generator', 'purchase-order-generator', 'proforma-invoice-generator', 'credit-note-generator', 'packing-slip-generator', 'bill-generator', 'expense-report-generator',
  ],
  load: () => import('./view.tsx'),
});
