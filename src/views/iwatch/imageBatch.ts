// Collect images entering the viewport in one render, then reveal settled results together.
export function createImageBatch(windowMs = 50, timeoutMs = 12000) {
  type Entry = { result?: { value: string } | { error: unknown }; resolve: (value: string) => void; reject: (error: unknown) => void }
  let collecting: Entry[] | undefined
  return (load: () => Promise<string>): Promise<string> => {
    if (!collecting) {
      const batch: Entry[] = collecting = []
      setTimeout(() => {
        collecting = undefined
        const release = () => {
          for (const entry of batch) {
            if (entry.result && 'value' in entry.result) entry.resolve(entry.result.value)
            else entry.reject(entry.result && 'error' in entry.result ? entry.result.error : new Error('图片加载超时'))
          }
        }
        const deadline = setTimeout(release, timeoutMs)
        Promise.all(batch.map(entry => completions.get(entry))).then(() => { clearTimeout(deadline); release() })
      }, windowMs)
    }
    const batch = collecting
    return new Promise<string>((resolve, reject) => {
      const entry: Entry = { resolve, reject }
      batch.push(entry)
      completions.set(entry, Promise.resolve().then(load).then(value => { entry.result = { value } }, error => { entry.result = { error } }))
    })
  }
}
const completions = new WeakMap<object, Promise<void>>()
export const revealImageBatch = createImageBatch()
