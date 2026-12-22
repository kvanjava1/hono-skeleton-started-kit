import * as fs from 'fs';
import * as path from 'path';
import { LOG_LEVELS, type LogLevel } from '../../configs/constants.ts';
import { configApp } from '../../configs/index.ts';

const LOGS_BASE_PATH = './storages/logs';

export const serviceName = process.env.SERVICE_NAME || 'app';

const logStreams = new Map<string, fs.WriteStream>();
let currentLogDate = '';

const closeAllStreams = (): void => {
  for (const stream of logStreams.values()) {
    stream.end();
  }
  logStreams.clear();
};

process.on('exit', closeAllStreams);

const cleanupOldLogs = (serviceDir: string): void => {
  try {
    if (!fs.existsSync(serviceDir)) return;

    const directories = fs.readdirSync(serviceDir)
      .filter(file => fs.statSync(path.join(serviceDir, file)).isDirectory())
      .sort()
      .reverse();

    const retentionDays = configApp.logRetentionDays;
    if (directories.length > retentionDays) {
      const toDelete = directories.slice(retentionDays);
      for (const dir of toDelete) {
        fs.rmSync(path.join(serviceDir, dir), { recursive: true, force: true });
      }
    }
  } catch (error) {
    console.error('[LoggerCleanup] Failed to cleanup old logs:', error);
  }
};

const ensureLogDirectory = (date: string): string => {
  const serviceDir = path.join(LOGS_BASE_PATH, serviceName);
  const dateDir = path.join(serviceDir, date);

  if (!fs.existsSync(dateDir)) {
    fs.mkdirSync(dateDir, { recursive: true });
    cleanupOldLogs(serviceDir);
  }

  return dateDir;
};

const getLogFileName = (level: LogLevel): string => {
  const fileNames: Record<LogLevel, string> = {
    [LOG_LEVELS.DEBUG]: 'debug.jsonl',
    [LOG_LEVELS.INFO]: 'info.jsonl',
    [LOG_LEVELS.WARN]: 'warning.jsonl',
    [LOG_LEVELS.ERROR]: 'errors.jsonl',
  };
  return fileNames[level];
};

const formatDate = (date: Date): string => {
  return date.toISOString().split('T')[0]!;
};

const getOrCreateStream = (dateStr: string, level: LogLevel): fs.WriteStream | null => {
  try {
    const key = `${dateStr}:${level}`;

    if (dateStr !== currentLogDate) {
      closeAllStreams();
      currentLogDate = dateStr;
    }

    let stream = logStreams.get(key);
    if (!stream) {
      const logDir = ensureLogDirectory(dateStr);
      const filePath = path.join(logDir, getLogFileName(level));
      stream = fs.createWriteStream(filePath, { flags: 'a' });
      stream.on('error', (err) => {
        console.error(`[LoggerStream] Write error [${filePath}]:`, err);
      });
      logStreams.set(key, stream);
    }

    return stream;
  } catch (error) {
    console.error('[LoggerStream] Failed to get/create stream:', error);
    return null;
  }
};

/**
 * Appends one pre-built log entry as a JSONL line to the dated file for its
 * level. Pure file transport: it does not filter levels, redact, or enrich
 * with request context — the logger facade owns those concerns.
 */
export const appendLog = (level: LogLevel, entry: Record<string, unknown>): void => {
  const dateStr = formatDate(new Date());
  const stream = getOrCreateStream(dateStr, level);
  if (stream) {
    stream.write(JSON.stringify(entry) + '\n');
  }
};