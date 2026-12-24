import { reactive } from 'vue'

const hero = /^https:\/\/cdn\.wristo\.io\/hero\/(?:[\w.-]+|[\w.-]+\/original)\.(?:png|jpe?g|webp)$/i

export function useCategoryThumbnail() {
  const failed = reactive(new Set<string>())
  function thumbnail(url: string) {
    if (!hero.test(url) || url.endsWith('.w400.webp') || failed.has(url)) return url
    return url + '.w400.webp'
  }
  function retryOriginal(url: string) {
    if (thumbnail(url) !== url) failed.add(url)
  }
  return { thumbnail, retryOriginal }
}
