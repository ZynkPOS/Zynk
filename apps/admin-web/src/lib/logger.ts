// Sistema de logging seguro e estruturado

export enum LogLevel {
  ERROR = 'error',
  WARN = 'warn', 
  INFO = 'info',
  DEBUG = 'debug'
}

type LogMetadata = Record<string, unknown>;

interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  context?: LogMetadata;
  userId?: string;
  sessionId?: string;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

class Logger {
  private isDevelopment = process.env.NODE_ENV === 'development';

  private formatLog(entry: LogEntry): string {
    const timestamp = new Date().toISOString();
    const contextStr = entry.context ? JSON.stringify(entry.context) : '';
    
    return `[${timestamp}] ${entry.level.toUpperCase()}: ${entry.message} ${contextStr}`;
  }

  private shouldLog(level: LogLevel): boolean {
    // Em produção, não logar DEBUG
    if (!this.isDevelopment && level === LogLevel.DEBUG) {
      return false;
    }
    return true;
  }

  private createLogEntry(
    level: LogLevel, 
    message: string, 
    context?: LogMetadata,
    error?: Error
  ): LogEntry {
    const entry: LogEntry = {
      level,
      message,
      timestamp: new Date().toISOString(),
      context: this.sanitizeContext(context)
    };

    if (error) {
      entry.error = {
        name: error.name,
        message: error.message,
        ...(this.isDevelopment && { stack: error.stack })
      };
    }

    return entry;
  }

  private sanitizeContext(context?: LogMetadata): LogMetadata | undefined {
    if (!context) return undefined;

    const sanitized: LogMetadata = { ...context };
    
    // Remove informações sensíveis
    const sensitiveKeys = ['password', 'token', 'key', 'secret', 'auth', 'credential'];
    
    Object.keys(sanitized).forEach(key => {
      if (sensitiveKeys.some(sensitive => key.toLowerCase().includes(sensitive))) {
        sanitized[key] = '[REDACTED]';
      }
    });

    return sanitized;
  }

  error(message: string, context?: LogMetadata, error?: Error) {
    if (!this.shouldLog(LogLevel.ERROR)) return;

    const entry = this.createLogEntry(LogLevel.ERROR, message, context, error);
    
    console.error(this.formatLog(entry), error);
    
    // Sempre enviar para API interna para visualização no admin
    this.sendToLoggingService(entry);
  }

  warn(message: string, context?: LogMetadata) {
    if (!this.shouldLog(LogLevel.WARN)) return;

    const entry = this.createLogEntry(LogLevel.WARN, message, context);
    
    console.warn(this.formatLog(entry));
    
    // Sempre enviar para API interna para visualização no admin
    this.sendToLoggingService(entry);
  }

  info(message: string, context?: LogMetadata) {
    if (!this.shouldLog(LogLevel.INFO)) return;

    const entry = this.createLogEntry(LogLevel.INFO, message, context);
    
    if (this.isDevelopment) {
      console.info(this.formatLog(entry));
    }
    
    // Sempre enviar para API interna para visualização no admin
    this.sendToLoggingService(entry);
  }

  debug(message: string, context?: LogMetadata) {
    if (!this.shouldLog(LogLevel.DEBUG)) return;

    const entry = this.createLogEntry(LogLevel.DEBUG, message, context);
    
    if (this.isDevelopment) {
      console.debug(this.formatLog(entry));
    }
  }

  private async sendToLoggingService(entry: LogEntry) {
    try {
      // Enviar para API de logs interna se estiver no servidor
      if (typeof window === 'undefined') {
        try {
          await fetch('http://localhost:3000/api/logs/add', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(entry)
          });
        } catch (apiError: unknown) {
          // Fallback para console se API falhar
          console.log(this.formatLog(entry), apiError);
        }
      }
    } catch (error: unknown) {
      // Fallback: usar console.log se logging service falhar
      console.log(this.formatLog(entry), error);
    }
  }

  // Métodos utilitários
  logApiRequest(method: string, path: string, userId?: string) {
    this.info('API Request', {
      method,
      path,
      userId,
      userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : undefined
    });
  }

  logAuthEvent(event: 'login' | 'logout' | 'token_refresh', userId: string, success: boolean) {
    this.info('Auth Event', {
      event,
      userId,
      success
    });
  }

  logSecurityEvent(event: string, details: LogMetadata) {
    this.warn('Security Event', {
      event,
      ...details
    });
  }
}

// Singleton instance
const logger = new Logger();

export default logger;

// Helpers para diferentes contextos
export const apiLogger = {
  request: (method: string, path: string, userId?: string) => 
    logger.logApiRequest(method, path, userId),
  
  error: (message: string, error: Error, context?: LogMetadata) =>
    logger.error(`API Error: ${message}`, context, error),
    
  success: (message: string, context?: LogMetadata) =>
    logger.info(`API Success: ${message}`, context)
};

export const authLogger = {
  login: (userId: string, success: boolean) =>
    logger.logAuthEvent('login', userId, success),
    
  logout: (userId: string) =>
    logger.logAuthEvent('logout', userId, true),
    
  tokenRefresh: (userId: string, success: boolean) =>
    logger.logAuthEvent('token_refresh', userId, success)
};

export const securityLogger = {
  suspiciousActivity: (event: string, details: LogMetadata) =>
    logger.logSecurityEvent(event, details),
    
  rateLimitExceeded: (ip: string, path: string) =>
    logger.logSecurityEvent('rate_limit_exceeded', { ip, path }),
    
  invalidToken: (token: string, reason: string) =>
    logger.logSecurityEvent('invalid_token', { 
      token: token.substring(0, 10) + '...', 
      reason 
    })
};