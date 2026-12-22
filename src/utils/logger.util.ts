import { LOG_LEVELS, type LogLevel } from '../configs/constants.ts';
import { configApp } from '../configs/index.ts';
import { getContext } from './context.util.ts';
import { appendLog, serviceName } from '../libraries/logging/index.ts';

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  [LOG_LEVELS.DEBUG]: 0,
  [LOG_LEVELS.INFO]: 1,
  [LOG_LEVELS.WARN]: 2,
  [LOG_LEVELS.ERROR]: 3,
};

export const isLevelEnabled = (level: LogLevel): boolean => {
  const configured = configApp.logLevel as LogLevel;
  const threshold =
    LEVEL_PRIORITY[configured] ?? LEVEL_PRIORITY[LOG_LEVELS.INFO];
  return LEVEL_PRIORITY[level] >= threshold;
};

const REDACTED = '[REDACTED]';
const SENSITIVE_KEYS = new Set([
  'password',
  'passwd',
  'token',
  'authorization',
  'secret',
  'cookie',
  'apikey',
  'creditcard',
]);

export const redactSensitive = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map(redactSensitive);
  }

  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      result[key] = SENSITIVE_KEYS.has(key.toLowerCase())
        ? REDACTED
        : redactSensitive(val);
    }
    return result;
  }

  return value;
};

const extractModule = (message: string): { module: string | null; msg: string } => {
  const match = message.match(/^\[([^\]]+)\]\s*(.*)/);
  if (match) return { module: match[1]!, msg: match[2] || match[1]! };
  return { module: null, msg: message };
};

const formatDataForJson = (data: unknown): Record<string, unknown> | string | null => {
  if (data === undefined || data === null) return null;

  if (data instanceof Error) {
    const obj: Record<string, unknown> = { message: data.message, name: data.name };
    if (data.stack) obj.stack = data.stack;
    return obj;
  }

  if (typeof data === 'object') {
    try {
      const cloned = JSON.parse(JSON.stringify(data)) as Record<string, unknown>;
      return redactSensitive(cloned) as Record<string, unknown>;
    } catch {
      return String(data);
    }
  }

  return String(data);
};

const writeToFile = (level: LogLevel, message: string, data?: unknown): void => {
  const now = new Date();
  const context = getContext();
  const { module, msg } = extractModule(message);
  const formattedData = formatDataForJson(data);

  const entry: Record<string, unknown> = {
    time: now.toISOString(),
    level: level.toUpperCase(),
    service: serviceName,
  };

  if (context?.requestId) entry.reqId = context.requestId;
  if (module) entry.module = module;
  entry.msg = msg;
  if (formattedData) entry.data = formattedData;

  appendLog(level, entry);
};

const formatTimestamp = (date: Date): string => {
  return date.toISOString().replace('T', ' ').substring(0, 19);
};

const logToConsole = (level: LogLevel, message: string, data?: unknown): void => {
  const timestamp = formatTimestamp(new Date());
  const levelUpper = level.toUpperCase();

  const consoleMethods: Record<LogLevel, (msg: string, ...args: unknown[]) => void> = {
    [LOG_LEVELS.DEBUG]: console.log,
    [LOG_LEVELS.INFO]: console.info,
    [LOG_LEVELS.WARN]: console.warn,
    [LOG_LEVELS.ERROR]: console.error,
  };

  const consoleMethod = consoleMethods[level];

  const context = getContext();
  const reqIdPart = context ? ` [ID: ${context.requestId}]` : '';

  if (data !== undefined) {
    consoleMethod(`[${timestamp}] [${levelUpper}]${reqIdPart} ${message}`, data);
  } else {
    consoleMethod(`[${timestamp}] [${levelUpper}]${reqIdPart} ${message}`);
  }
};

export const logger = {
  debug(message: string, data?: unknown): void {
    if (!isLevelEnabled(LOG_LEVELS.DEBUG)) return;
    writeToFile(LOG_LEVELS.DEBUG, message, data);
    logToConsole(LOG_LEVELS.DEBUG, message, data);
  },

  info(message: string, data?: unknown): void {
    if (!isLevelEnabled(LOG_LEVELS.INFO)) return;
    writeToFile(LOG_LEVELS.INFO, message, data);
    logToConsole(LOG_LEVELS.INFO, message, data);
  },

  warn(message: string, data?: unknown): void {
    if (!isLevelEnabled(LOG_LEVELS.WARN)) return;
    writeToFile(LOG_LEVELS.WARN, message, data);
    logToConsole(LOG_LEVELS.WARN, message, data);
  },

  error(message: string, data?: unknown): void {
    if (!isLevelEnabled(LOG_LEVELS.ERROR)) return;
    writeToFile(LOG_LEVELS.ERROR, message, data);
    logToConsole(LOG_LEVELS.ERROR, message, data);
  },
};

export type Logger = typeof logger;