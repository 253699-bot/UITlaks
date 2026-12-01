import test from 'node:test';
import assert from 'node:assert/strict';
import { markdownService } from '../src/shared/service/markdown.service.ts';
import { formatService } from '../src/shared/service/format.service.ts';

test('markdown escapa HTML y convierte encabezados, listas y enlaces', () => {
  const html = markdownService.toHtml('# Hola\n\nTexto **fuerte** <script>x</script>\n\n- uno\n- dos\n\n[sitio](https://ejemplo.com)');
  assert.match(html, /<h2>Hola<\/h2>/);
  assert.match(html, /<strong>fuerte<\/strong>/);
  assert.match(html, /&lt;script&gt;/);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /<ul>\n<li>uno<\/li>\n<li>dos<\/li>\n<\/ul>/);
  assert.match(html, /<a href="https:\/\/ejemplo.com"/);
});

test('markdown no permite enlaces javascript:', () => {
  assert.doesNotMatch(markdownService.toHtml('[x](javascript:alert(1))'), /href=/);
});

test('formatService', () => {
  assert.equal(formatService.slugify('Diseño de Interfaces ¡Simples!'), 'diseno-de-interfaces-simples');
  assert.equal(formatService.duration(134), '2 min 14 s');
  assert.equal(formatService.duration(0), '0 s');
  assert.equal(formatService.delta(12.34), '+12.3%');
});
