/**
 * Classificação estruturada de erros de persistência/comunicação com o Neon.
 * Separa explicitamente: modo offline, falha de rede/DNS, autenticação/permissão,
 * RPC ausente e erros de validação de negócio.
 */

export type OrderErrorKind = 'offline' | 'network' | 'auth' | 'rpc_missing' | 'validation' | 'unknown';

export interface ClassifiedOrderError {
  kind: OrderErrorKind;
  message: string;
}

export function classifyOrderError(error: unknown, isOfflineMode = false): ClassifiedOrderError {
  if (isOfflineMode) {
    return {
      kind: 'offline',
      message: 'Sem conexão configurada com o banco Neon. Verifique as variáveis de ambiente do deploy.',
    };
  }

  const rawMessage =
    error && typeof error === 'object' && 'message' in error
      ? String((error as { message: unknown }).message || '').trim()
      : typeof error === 'string'
        ? error.trim()
        : '';

  const code =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code: unknown }).code || '').trim()
      : '';

  const status =
    error && typeof error === 'object' && 'status' in error
      ? Number((error as { status: unknown }).status)
      : NaN;

  const lower = rawMessage.toLowerCase();

  // 1. Modo offline propagado diretamente
  if (lower.includes('sem conexão configurada')) {
    return { kind: 'offline', message: rawMessage };
  }

  // 2. Falha de rede / DNS / timeout / 5xx
  if (
    error instanceof TypeError ||
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('err_name_not_resolved') ||
    lower.includes('load failed') ||
    lower.includes('aborted') ||
    lower.includes('timeout') ||
    (Number.isFinite(status) && status >= 500)
  ) {
    return {
      kind: 'network',
      message: 'Falha de comunicação com o servidor. Verifique sua conexão e tente novamente.',
    };
  }

  // 3. Autenticação / sessão expirada / permissão RLS
  if (
    status === 401 ||
    status === 403 ||
    code === '42501' ||
    code === 'PGRST301' ||
    lower.includes('permission denied') ||
    lower.includes('jwt') ||
    lower.includes('unauthorized') ||
    lower.includes('forbidden') ||
    lower.includes('row-level security')
  ) {
    return {
      kind: 'auth',
      message: 'Sessão expirada ou sem permissão administrativa. Faça login novamente para gravar pedidos.',
    };
  }

  // 4. Função RPC ausente no banco
  if (
    code === 'PGRST202' ||
    code === '42883' ||
    (lower.includes('could not find the function') && lower.includes('schema cache'))
  ) {
    return {
      kind: 'rpc_missing',
      message: 'Serviço de gravação de pedidos indisponível no banco de dados. Verifique as migrações do Neon.',
    };
  }

  // 5. Erro de validação / regra de negócio (PostgreSQL RAISE EXCEPTION -> P0001)
  if (code === 'P0001' || rawMessage.length > 0) {
    return {
      kind: 'validation',
      message: rawMessage || 'Dados do pedido inválidos. Revise os itens e tente novamente.',
    };
  }

  return {
    kind: 'unknown',
    message: 'Não foi possível confirmar a gravação. Tente novamente.',
  };
}
