import { QuickTool } from '../../shared/quick-tool/view.tsx';
import { modes } from './modes.ts';

export default function View() {
  return <QuickTool toolId="mock-data-generator" modes={modes} />;
}
