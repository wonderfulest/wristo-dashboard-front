/** Allocate across all series, including designs not yet saved to the server.
 * Concurrent editors remain protected by the draft revision on save.
 */
export function nextDesignId(
  series: ReadonlyArray<{ designs: ReadonlyArray<{ id: string }> }>,
  random: () => number = Math.random,
): string {
  let maximum = 99999
  for (const group of series) for (const design of group.designs) {
    if (/^[1-9]\d{5}$/.test(design.id)) maximum = Math.max(maximum, Number(design.id))
  }
  if (maximum === 99999) return '100000'
  if (maximum === 999999) throw new Error('六位表盘 ID 已用尽，无法新建表盘')
  const step = 1 + Math.floor(random() * Math.min(9, 999999 - maximum))
  return String(maximum + step)
}
