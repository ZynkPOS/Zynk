import { useState, useCallback } from 'react';
import { useToast } from '@/hooks/use-toast';
import logger from '@/lib/logger';

type ApiMethod = 'GET' | 'POST' | 'PUT' | 'DELETE';

interface UseApiOptions<TResult> {
  onSuccess?: (data: TResult) => void;
  onError?: (error: Error) => void;
  successMessage?: string;
  errorMessage?: string;
}

export const useApi = <TResult = unknown, TPayload = unknown>(
  endpoint: string,
  options: UseApiOptions<TResult> = {}
) => {
  const [data, setData] = useState<TResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const { toast } = useToast();

  const execute = useCallback(async (
    method: ApiMethod = 'GET',
    body?: TPayload
  ) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
        credentials: 'include'
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = (await response.json()) as TResult;
      setData(result);

      if (options.successMessage) {
        toast({
          title: 'Sucesso',
          description: options.successMessage,
        });
      }

      options.onSuccess?.(result);
      return result;

    } catch (error: unknown) {
      const err = error instanceof Error ? error : new Error('Erro desconhecido na requisição');
      setError(err);

      logger.error('API Error', {
        endpoint,
        method,
        body
      }, err);

      if (options.errorMessage) {
        toast({
          title: 'Erro',
          description: options.errorMessage,
          variant: 'destructive',
        });
      }

      options.onError?.(err);
      throw err;

    } finally {
      setIsLoading(false);
    }
  }, [endpoint, options, toast]);

  const get = useCallback(() => execute('GET'), [execute]);
  const post = useCallback((body: TPayload) => execute('POST', body), [execute]);
  const put = useCallback((body: TPayload) => execute('PUT', body), [execute]);
  const del = useCallback(() => execute('DELETE'), [execute]);

  return {
    data,
    isLoading,
    error,
    execute,
    get,
    post,
    put,
    delete: del,
  };
};