import { SlidersHorizontal } from 'lucide-react';
import { quickTool } from '../../shared/quick-tool/define.ts';

export default quickTool({
  id: 'photo-editor',
  groupKey: 'groups.images',
  keywords: ['photo filters', 'effects', 'chỉnh ảnh', 'bộ lọc'],
  icon: SlidersHorizontal,
  pages: [
    'grayscale-image', 'sepia-image', 'invert-image', 'black-and-white-image', 'duotone-image', 'colorize-image', 'change-image-hue', 'image-gamma-correction', 'posterize-image', 'solarize-image', 'blur-image', 'sharpen-image', 'pixelate-image', 'halftone-image', 'emboss-image', 'image-edge-detection', 'photo-to-sketch', 'add-vignette-to-image', 'add-film-grain',
  ],
  load: () => import('./view.tsx'),
});
