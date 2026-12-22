import { QuickTool } from '../../shared/quick-tool/view.tsx';
import { modes } from './modes.ts';

export default function View() {
  return <QuickTool toolId="git-branch-name-generator" modes={modes} />;
}
