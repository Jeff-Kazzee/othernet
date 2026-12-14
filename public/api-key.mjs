// Run before browser submission, key storage and provider requests. Match
// recognizable Claude login tokens even in pasted cookie or environment lines.
// Other providers (including custom endpoints) choose their own key formats.
export function assertApiKey(key) {
  if (typeof key === 'string' && /(?:^|[\s:="'`])sk-ant-(?:oat|ort|sid)\d*-/i.test(key)) {
    throw Object.assign(Error('Keep Claude sign-in tokens private. Enter an API key here or use Claude Code directly.'),{code:'credential'});
  }
  if (typeof key !== 'string' || !/^[!-~]{1,4096}$/.test(key)) {
    throw Error('Supply a valid key for this connection.');
  }
}
