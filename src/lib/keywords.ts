import type { Evidence } from '../types'

const ZH_STOP = new Set('我们 你们 他们 她们 它们 自己 这个 那个 这些 那些 什么 怎么 为什么 因为 所以 但是 然后 如果 就是 还是 或者 而且 已经 可以 没有 不是 一个 一些 一下 时候 现在 其实 觉得 知道 比较 非常 特别 可能 应该 需要 这样 那样 之后 之前 这里 那里 一直 一般 大家 东西 事情 问题 还有 只是 真的 主要 最后 通常 很多 每个 一样 来说 的话 不会 不能 只有 一点 而不是 都在 直接 只要 宁愿 在一起 一起 开始 出来 起来 这么 那么 怎样 然而 不过 以及 通过 对于 关于 之间 其中 甚至 尤其 总是 经常 有些 有的 每次 比如 例如 这种 那种 还要 如何 能够 是否 不同 更多 已经 另外 而是 由于 此外'.split(' '))
const EN_STOP = new Set('the a an and or but if then so to of in on at for with from by as is are was were be been being it its this that these those i me my we our you your they them their he she his her not no do does did have has had will would can could should just really very also more most some any all into about than there here what when where which who how why get got one two like make'.split(' '))

/**
 * Recurring terms across quotes, counted by how many quotes contain them.
 * Runs locally with the browser's word segmenter, so it needs no AI and works for Chinese and English.
 */
export function keywords(evidence: Evidence[], lang: 'zh' | 'en', limit = 16) {
  if (typeof Intl === 'undefined' || !('Segmenter' in Intl)) return []
  const seg = new Intl.Segmenter(lang === 'zh' ? 'zh' : 'en', { granularity: 'word' })
  const df = new Map<string, Set<string>>()
  for (const e of evidence) {
    for (const s of seg.segment(e.quote)) {
      if (!s.isWordLike) continue
      const w = s.segment.toLowerCase()
      const cjk = /[\u4e00-\u9fff]/.test(w)
      if (cjk ? w.length < 2 : w.length < 4) continue
      if (/^\d+$/.test(w) || ZH_STOP.has(w) || EN_STOP.has(w)) continue
      if (!df.has(w)) df.set(w, new Set())
      df.get(w)!.add(e.id)
    }
  }
  return [...df.entries()]
    .filter(([, ids]) => ids.size >= 2)
    .sort((a, b) => b[1].size - a[1].size || b[0].length - a[0].length)
    .slice(0, limit)
    .map(([term, ids]) => ({ term, evidenceIds: [...ids] }))
}
