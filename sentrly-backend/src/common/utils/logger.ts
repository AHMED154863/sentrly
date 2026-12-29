import { env } from '../../config/env';

type Level = 'info' | 'warn' | 'error';

// Tests assert on behaviour, not on log lines.
const SILENT = env.NODE_ENV === 'test';

/**
 * Structured JSON logs. Never log request bodies, passwords, tokens,
 * parent phone numbers or anything else that identifies a child.
 */
function write(level: Level, message: string, meta: Record<string, unknown> = {}): void {
  if (SILENT && level !== 'error') {
    return;
  }
  const line = JSON.stringify({ level, message, time: new Date().toISOString(), ...meta });
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (message: string, meta?: Record<string, unknown>) => write('info', message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => write('warn', message, meta),
  error: (message: string, meta?: Record<string, unknown>) => write('error', message, meta),
};
