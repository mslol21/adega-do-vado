// Retry transient reads once; never convert a failed read into an empty list.
export async function catalogQuery<T>(
  query: (signal: AbortSignal) => PromiseLike<{ data: T; error: unknown }>,
  timeoutMs = 15000,
  outerSignal?: AbortSignal
) {
  for (let attempt = 0; ; attempt++) {
    if (outerSignal?.aborted) {
      return { data: null, error: new DOMException('Aborted', 'AbortError') };
    }
    const controller = new AbortController();
    const onOuterAbort = () => controller.abort();
    outerSignal?.addEventListener('abort', onOuterAbort, { once: true });
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error('O servidor demorou para responder. Tente novamente em instantes.'));
        }, timeoutMs);
      });
      const result = await Promise.race([query(controller.signal), timeout]);
      if (!result.error || attempt === 1 || outerSignal?.aborted) return result;
    } catch (error) {
      if (attempt === 1 || outerSignal?.aborted) return { data: null, error };
    } finally {
      clearTimeout(timer);
      outerSignal?.removeEventListener('abort', onOuterAbort);
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
}

export async function catalogPages<T>(
  query: (from: number, to: number, signal: AbortSignal) => PromiseLike<{ data: T[] | null; error: unknown }>,
  pageSize = 100,
  onPage?: (accumulatedRows: T[]) => void,
  outerSignal?: AbortSignal
) {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    if (outerSignal?.aborted) {
      return { data: null, error: new DOMException('Aborted', 'AbortError') };
    }
    const result = await catalogQuery(
      signal => query(from, from + pageSize - 1, signal),
      15000,
      outerSignal
    );
    if (result.error) return { data: null, error: result.error };
    const page = result.data || [];
    rows.push(...page);
    if (onPage && page.length > 0 && !outerSignal?.aborted) {
      onPage([...rows]);
    }
    if (page.length < pageSize) return { data: rows, error: null };
  }
}
