import { NextRequest } from 'next/server';
import { ZodSchema, ZodError } from 'zod';
import logger from './logger';

export interface ValidationResult<T> {
  success: boolean;
  data?: T;
  error?: {
    message: string;
    details: Array<{
      field: string;
      message: string;
    }>;
  };
}

/**
 * Valida dados usando schema Zod
 */
export function validateData<T>(
  schema: ZodSchema<T>,
  data: unknown,
  context?: string
): ValidationResult<T> {
  try {
    const validatedData = schema.parse(data);
    return {
      success: true,
      data: validatedData,
    };
  } catch (error) {
    if (error instanceof ZodError) {
      const details = error.issues.map(issue => ({
        field: issue.path.join('.') || 'unknown',
        message: issue.message,
      }));

      logger.warn('Validation failed', {
        context: context || 'unknown',
        errors: details,
      });

      return {
        success: false,
        error: {
          message: 'Dados inválidos',
          details,
        },
      };
    }

    // Erro inesperado
    if (error instanceof Error) {
      logger.error('Unexpected validation error', { context: context || 'unknown' }, error);
    } else {
      logger.error('Unexpected validation error', {
        context: context || 'unknown',
        error
      });
    }

    return {
      success: false,
      error: {
        message: 'Erro interno de validação',
        details: [],
      },
    };
  }
}

/**
 * Valida body de requisição JSON
 */
export async function validateRequestBody<T>(
  request: NextRequest,
  schema: ZodSchema<T>,
  context?: string
): Promise<ValidationResult<T>> {
  try {
    const body = await request.json().catch(() => ({}));
    return validateData(schema, body, context || 'request-body');
  } catch (error) {
    if (error instanceof Error) {
      logger.error('Error parsing request body', { context: context || 'request-body' }, error);
    } else {
      logger.error('Error parsing request body', {
        context: context || 'request-body',
        error
      });
    }

    return {
      success: false,
      error: {
        message: 'Formato de dados inválido',
        details: [],
      },
    };
  }
}

/**
 * Valida query parameters
 */
export function validateQueryParams<T>(
  request: NextRequest,
  schema: ZodSchema<T>,
  context?: string
): ValidationResult<T> {
  const { searchParams } = new URL(request.url);
  const params: Record<string, string | string[]> = {};

  // Converter URLSearchParams para objeto
  for (const [key, value] of searchParams.entries()) {
    if (params[key]) {
      // Se já existe, converter para array
      if (Array.isArray(params[key])) {
        (params[key] as string[]).push(value);
      } else {
        params[key] = [params[key] as string, value];
      }
    } else {
      params[key] = value;
    }
  }

  return validateData(schema, params, context || 'query-params');
}

/**
 * Valida parâmetros de rota
 */
export function validateRouteParams<T>(
  params: Record<string, string | string[]>,
  schema: ZodSchema<T>,
  context?: string
): ValidationResult<T> {
  return validateData(schema, params, context || 'route-params');
}

/**
 * Sanitiza string removendo caracteres perigosos
 */
export function sanitizeString(input: string, maxLength: number = 1000): string {
  return input
    .trim()
    .replace(/[<>]/g, '') // Remove caracteres HTML básicos
    .replace(/javascript:/gi, '') // Remove protocolos perigosos
    .replace(/on\w+=/gi, '') // Remove event handlers
    .substring(0, maxLength);
}

/**
 * Sanitiza objeto recursivamente
 */
export function sanitizeObject<T extends Record<string, unknown>>(
  obj: T,
  stringMaxLength: number = 1000
): T {
  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(obj)) {
    if (typeof value === 'string') {
      sanitized[key] = sanitizeString(value, stringMaxLength);
    } else if (Array.isArray(value)) {
      sanitized[key] = value.map(item => 
        typeof item === 'string' ? sanitizeString(item, stringMaxLength) :
        typeof item === 'object' && item !== null ? sanitizeObject(item as Record<string, unknown>, stringMaxLength) :
        item
      );
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizeObject(value as Record<string, unknown>, stringMaxLength);
    } else {
      sanitized[key] = value;
    }
  }

  return sanitized as T;
}

/**
 * Valida e sanitiza dados de entrada
 */
export function validateAndSanitize<T>(
  schema: ZodSchema<T>,
  data: unknown,
  context?: string
): ValidationResult<T> {
  // Primeiro sanitizar se for objeto
  let sanitizedData = data;
  if (typeof data === 'object' && data !== null && !Array.isArray(data)) {
    sanitizedData = sanitizeObject(data as Record<string, unknown>);
  }

  // Depois validar
  return validateData(schema, sanitizedData, context);
}

/**
 * Middleware helper para validação completa de API
 */
export async function validateAPI<TBody, TQuery, TParams>(
  request: NextRequest,
  options: {
    bodySchema?: ZodSchema<TBody>;
    querySchema?: ZodSchema<TQuery>;
    paramsSchema?: ZodSchema<TParams>;
    routeParams?: Record<string, string | string[]>;
  }
): Promise<{
  success: boolean;
  data?: {
    body?: TBody;
    query?: TQuery;
    params?: TParams;
  };
  error?: {
    message: string;
    details: Array<{ field: string; message: string }>;
  };
}> {
  const results: {
    body?: TBody;
    query?: TQuery;
    params?: TParams;
  } = {};
  const allErrors: Array<{ field: string; message: string }> = [];

  // Validar body
  if (options.bodySchema) {
    const bodyResult = await validateRequestBody(request, options.bodySchema, 'body');
    if (!bodyResult.success) {
      allErrors.push(...(bodyResult.error?.details || []));
    } else {
      results.body = bodyResult.data;
    }
  }

  // Validar query
  if (options.querySchema) {
    const queryResult = validateQueryParams(request, options.querySchema, 'query');
    if (!queryResult.success) {
      allErrors.push(...(queryResult.error?.details || []));
    } else {
      results.query = queryResult.data;
    }
  }

  // Validar params
  if (options.paramsSchema && options.routeParams) {
    const paramsResult = validateRouteParams(options.routeParams, options.paramsSchema, 'params');
    if (!paramsResult.success) {
      allErrors.push(...(paramsResult.error?.details || []));
    } else {
      results.params = paramsResult.data;
    }
  }

  if (allErrors.length > 0) {
    return {
      success: false,
      error: {
        message: 'Dados inválidos',
        details: allErrors,
      },
    };
  }

  return {
    success: true,
    data: results,
  };
}