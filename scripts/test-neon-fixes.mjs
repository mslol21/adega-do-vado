import assert from 'node:assert/strict';
import { classifyOrderError } from '../src/utils/orderError.ts';
import { isValidImageUrl, sanitizeImageUrl, sanitizeImageList } from '../src/utils/imageFallback.ts';
import { buildReceiptHtml, printReceipt } from '../src/utils/printReceipt.ts';

console.log('=== TESTES DE CORREÇÕES NEON (DADOS FICTÍCIOS) ===');

// 1. Classificação de erros de persistência
assert.equal(classifyOrderError(null, true).kind, 'offline');
assert.equal(classifyOrderError(new TypeError('Failed to fetch'), false).kind, 'network');
assert.equal(classifyOrderError({ status: 503, message: 'Service Unavailable' }, false).kind, 'network');
assert.equal(classifyOrderError({ code: '42501', message: 'permission denied for function save_order_atomic' }, false).kind, 'auth');
assert.equal(classifyOrderError({ status: 401, message: 'JWT expired' }, false).kind, 'auth');
assert.equal(classifyOrderError({ code: 'PGRST202', message: 'Could not find the function in the schema cache' }, false).kind, 'rpc_missing');
assert.equal(classifyOrderError({ code: 'P0001', message: 'Estoque insuficiente: Produto Teste' }, false).kind, 'validation');
assert.equal(classifyOrderError({ code: 'P0001', message: 'Estoque insuficiente: Produto Teste' }, false).message, 'Estoque insuficiente: Produto Teste');
assert.equal(classifyOrderError({}, false).kind, 'unknown');
console.log('✓ 1. Classificação de erros (offline, network, auth, rpc_missing, validation, unknown): OK');

// 2. Sanitização de URLs de imagem (bloqueio de supabase.co morto e Base64 quebrado)
assert.equal(isValidImageUrl('https://ksabsgoaofxuqkdxnblp.supabase.co/storage/v1/object/public/products/adega/test.webp'), false);
assert.equal(sanitizeImageUrl('https://ksabsgoaofxuqkdxnblp.supabase.co/storage/v1/object/public/products/adega/test.webp'), '');
assert.equal(isValidImageUrl('data:image/webp;base64'), false);
assert.equal(isValidImageUrl('UklGRtyZAwBXRUJQVlA4INCZAwBwHQmd'), false);
assert.equal(isValidImageUrl('https://storage.neon.tech/v1/projects/p/branches/b/buckets/products/objects/adega/foto.webp'), true);
assert.equal(isValidImageUrl('/logo.png'), true);
assert.equal(isValidImageUrl('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='), true);
assert.deepEqual(
  sanitizeImageList([
    'https://ksabsgoaofxuqkdxnblp.supabase.co/storage/v1/object/public/products/a.jpg',
    'data:image/webp;base64',
    'UklGRbroken',
    'https://storage.neon.tech/v1/projects/p/branches/b/buckets/products/objects/a.webp',
  ]),
  ['https://storage.neon.tech/v1/projects/p/branches/b/buckets/products/objects/a.webp']
);
console.log('✓ 2. Sanitização de URLs de imagem e bloqueio de legado supabase.co: OK');

// 3. Geração HTML e impressão via iframe oculto com documento TESTE fictício
const testOrder = {
  id: '00000000-0000-4000-8000-000000000099',
  store_id: 'adega',
  order_number: 99999,
  source: 'INTERNO',
  order_type: 'BALCAO',
  status: 'NOVO',
  customer_name: 'TESTE - CLIENTE FICTICIO',
  payment_method: 'pix',
  subtotal: 100,
  delivery_fee: 0,
  discount: 10,
  total: 90,
  notes: 'DOCUMENTO FICTICIO DE TESTE',
  created_at: '2026-12-02T15:00:00.000Z',
  updated_at: '2026-12-02T15:00:00.000Z',
  items: [
    {
      id: 'it-1',
      order_id: '00000000-0000-4000-8000-000000000099',
      product_name: 'ITEM TESTE <script>alert(1)</script> (Desc: R$ 10.00)',
      quantity: 2,
      unit_price: 50,
      total_price: 100,
    },
  ],
};

const html = buildReceiptHtml(testOrder);
assert.ok(html.includes('SENHA #99999'));
assert.ok(html.includes('DOCUMENTO FICTICIO DE TESTE'));
assert.ok(!html.includes('<script>alert(1)</script>'));
assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
assert.ok(!html.includes('window.close()'), 'HTML não deve embutir window.close() prematuro');

// Edge cases: order_number indefinido e data inválida
const edgeHtml = buildReceiptHtml({ ...testOrder, order_number: undefined, created_at: 'invalida' });
assert.ok(edgeHtml.includes('SENHA #-'));
assert.ok(!edgeHtml.includes('Invalid Date'));

// Simulação de impressão via iframe oculto (sem acionar impressora real nem window.open)
let iframeWritten = '';
let iframePrinted = false;
let iframeRemoved = false;
let afterPrintCb = null;
let windowOpenCalled = false;

globalThis.window = {
  open: () => { windowOpenCalled = true; return null; }
};
globalThis.document = {
  body: {
    appendChild: () => {},
  },
  createElement: (tag) => {
    assert.equal(tag, 'iframe');
    return {
      style: {},
      setAttribute: () => {},
      remove: () => { iframeRemoved = true; },
      contentWindow: {
        document: {
          open: () => {},
          write: (chunk) => { iframeWritten += chunk; },
          close: () => {},
        },
        addEventListener: (ev, cb) => { if (ev === 'afterprint') afterPrintCb = cb; },
        focus: () => {},
        print: () => { iframePrinted = true; },
      },
    };
  },
};

const ok = printReceipt(testOrder);
assert.equal(ok, true);
assert.equal(windowOpenCalled, false, 'Não deve chamar window.open quando iframe está disponível');
assert.ok(iframeWritten.includes('SENHA #99999'));
await new Promise(r => setTimeout(r, 200));
assert.equal(iframePrinted, true, 'frameWindow.print() deve ser acionado');
assert.equal(iframeRemoved, false, 'iframe não deve ser removido antes de afterprint');
afterPrintCb();
assert.equal(iframeRemoved, true, 'iframe deve ser limpo após afterprint');
console.log('✓ 3. Geração HTML e impressão via iframe oculto (TESTE fictício, sem popup): OK');

console.log('=== TODOS OS TESTES DE CORREÇÕES NEON PASSARAM! ===');
