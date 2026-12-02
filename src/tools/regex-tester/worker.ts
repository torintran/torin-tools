import { serveWorker } from '../../shared/run-in-worker.ts';
import { runRegex, type RegexJob, type RegexResult } from './regex.ts';

serveWorker<RegexJob, RegexResult>(runRegex);
