import { describe, expect, it } from 'vitest';
import { jsonForScript } from '@/lib/json-script';

describe('jsonForScript', () => {
  it('escapes < so a script terminator cannot break out', () => {
    const out = jsonForScript({ name: '</script><img onerror=x>' });
    expect(out).not.toContain('<');
    expect(JSON.parse(out)).toEqual({ name: '</script><img onerror=x>' });
  });

  it('leaves plain data unchanged', () => {
    expect(jsonForScript([{ a: 1 }])).toBe('[{"a":1}]');
  });
});
