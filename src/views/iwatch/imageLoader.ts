// Reveal each decoded image immediately; a slow image must not delay its siblings.
export function createImageLoader(timeoutMs = 12000) {
  return (load: () => Promise<string>): Promise<string> => new Promise((resolve, reject) => {
    const deadline = setTimeout(() => reject(new Error('图片加载超时')), timeoutMs)
    Promise.resolve().then(load).then(
      value => { clearTimeout(deadline); resolve(value) },
      error => { clearTimeout(deadline); reject(error) },
    )
  })
}
export const loadPreviewImage = createImageLoader()
