import { LetterText } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'word-counter',
  groupKey: 'groups.text',
  keywords: ['word count', 'count characters', 'length', 'đếm từ', 'đếm ký tự', 'số từ'],
  icon: LetterText,
  pages: [
    'character-counter', 'line-counter', 'sentence-counter', 'paragraph-counter', 'reading-time-calculator',
    'duplicate-word-finder', 'repeated-phrase-finder',
  ],
  load: () => import('./view.tsx'),
});
