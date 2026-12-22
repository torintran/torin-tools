import { FileTool } from '../../shared/file-tool/view.tsx';
import { modes } from './modes.ts';

export default function View() {
  return <FileTool toolId="pdf-page-layout" modes={modes} />;
}
