/** Serialize a value for embedding in `<script type="application/json">`; escapes `<` so `</script>` can't break out. */
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}
