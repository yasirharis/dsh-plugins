window.__ModuleLoader__.load({
  id: '@local/ultra-saver',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useState } = React

    const PACKAGE_NAME = '@local/ultra-saver'
    const NS = 'ultraSaver'
    const RPC_PATH = '/ultra-saver'

    const en = {
      heading: 'Savings',
      subtitle: 'Local statistics from ultra-saver. Provider usage is observed; token savings are estimates.',
      loading: 'Loading savings…',
      refresh: 'Refresh',
      refreshing: 'Refreshing…',
      retry: 'Retry',
      error: 'Could not load savings.',
      since: 'Recorded since',
      cavemanTitle: 'Caveman stats',
      rtkTitle: 'RTK gain',
      netSaved: 'Est. net tokens saved',
      grossSaved: 'Est. gross output saved',
      replies: 'Replies',
      inputTokens: 'Input tokens',
      outputTokens: 'Output tokens',
      cacheRead: 'Cache read',
      overhead: 'Prompt overhead',
      rtkOfficial: 'Official RTK CLI report — all records visible to rtk gain',
      rtkScoped: 'Ultra-saver only',
      commands: 'Commands',
      rtkSaved: 'RTK tokens saved',
      rtkAvg: 'Avg. saving',
      applied: 'Filters applied',
      candidates: 'Candidates',
      bytesSaved: 'Bytes saved',
      estTokens: 'Est. tokens saved',
      fallbacks: 'Fallbacks',
      unavailable: 'Official rtk gain unavailable',
      estimateNote: 'Output-savings estimate uses the configured reduction percentage; prompt overhead is estimated from the Caveman section size.',
      negativeNet: 'Negative net: estimated Caveman prompt overhead exceeds estimated saving on visible prose.',
      updated: 'Updated',
      byteNote: 'RTK byte-to-token values use UTF-8 bytes / 4. Delivered bytes include the full-original pointer.',
    }

    const zh = {
      heading: '节省统计',
      subtitle: 'ultra-saver 的本地统计。模型使用量来自实际报告；节省的 token 为估算值。',
      loading: '正在加载统计…',
      refresh: '刷新',
      refreshing: '正在刷新…',
      retry: '重试',
      error: '无法加载统计。',
      since: '记录起始时间',
      cavemanTitle: 'Caveman 统计',
      rtkTitle: 'RTK gain',
      netSaved: '预计净节省 token',
      grossSaved: '预计输出节省（毛值）',
      replies: '回复次数',
      inputTokens: '输入 token',
      outputTokens: '输出 token',
      cacheRead: '缓存读取',
      overhead: '提示词开销',
      rtkOfficial: 'RTK 官方 CLI 报告 — rtk gain 可见的全部记录',
      rtkScoped: '仅 ultra-saver',
      commands: '命令次数',
      rtkSaved: 'RTK 节省 token',
      rtkAvg: '平均节省',
      applied: '已应用过滤',
      candidates: '候选次数',
      bytesSaved: '节省字节',
      estTokens: '预计节省 token',
      fallbacks: '回退次数',
      unavailable: '官方 rtk gain 不可用',
      estimateNote: '输出节省估算采用配置的缩减百分比；提示词开销根据 Caveman 提示段大小估算。',
      negativeNet: '净值为负：估算的 Caveman 提示词开销超过了可见文本的预计节省。',
      updated: '更新时间',
      byteNote: 'RTK 字节到 token 使用 UTF-8 字节数 / 4 估算。交付字节数包含完整原文指针。',
    }

    const CSS = `
.us-section { margin-top: 20px; color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 1.45; }
.us-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.us-title { margin: 0; font-size: 15px; font-weight: 600; }
.us-sub { margin: 4px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; }
.us-refresh { flex: none; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary); padding: 5px 10px; font: inherit; font-size: 12px; cursor: pointer; }
.us-refresh:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.us-refresh:disabled { opacity: 0.6; cursor: default; }
.us-refresh:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.us-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(235px, 1fr)); gap: 10px; margin-top: 12px; }
.us-card { min-width: 0; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); padding: 12px; }
.us-card h4 { margin: 0 0 8px; font-size: 13px; font-weight: 600; }
.us-scope { margin: 0 0 8px; color: var(--dsw-alias-label-secondary); font-size: 11px; }
.us-big { font-size: 21px; font-weight: 600; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
.us-big.us-negative { color: var(--dsw-alias-state-error-primary); }
.us-big-label { margin-bottom: 9px; color: var(--dsw-alias-label-secondary); font-size: 11px; }
.us-facts { display: grid; grid-template-columns: 1fr auto; gap: 3px 10px; margin: 0; }
.us-facts dt { color: var(--dsw-alias-label-secondary); min-width: 0; }
.us-facts dd { margin: 0; font-variant-numeric: tabular-nums; text-align: right; }
.us-note { margin: 9px 0 0; color: var(--dsw-alias-label-secondary); font-size: 11px; }
.us-status { padding: 16px 0; color: var(--dsw-alias-label-secondary); }
.us-error { display: flex; align-items: center; gap: 10px; margin-top: 12px; padding: 9px 10px; border: 1px solid var(--dsw-alias-state-error-primary); border-radius: 9px; background: var(--dsw-alias-bg-layer-1); }
.us-error span { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.us-detail { color: var(--dsw-alias-label-secondary); font-size: 11px; }
@media (max-width: 520px) { .us-head { flex-wrap: wrap; } }
`

    function isOurSubject(subject) {
      return subject !== null
        && typeof subject === 'object'
        && (subject.kind === 'bundle' || subject.kind === 'row')
        && subject.pkg?.name === PACKAGE_NAME
    }

    function compact(value) {
      return new Intl.NumberFormat('en-US').format(Math.round(Number.isFinite(value) ? value : 0))
    }

    function rpcValue(result) {
      if (result && result.ok === true) return result.value
      throw new Error(result?.error?.message || 'The Host could not return ultra-saver statistics.')
    }

    function FactList({ items }) {
      return h('dl', { className: 'us-facts' },
        items.flatMap(([label, value], index) => [
          h('dt', { key: `l${index}` }, label),
          h('dd', { key: `v${index}` }, value),
        ]))
    }

    function CavemanCard({ caveman, t }) {
      const all = caveman.allTime
      const negative = all.estimatedNetSavedTokens < 0
      return h('section', { className: 'us-card', 'aria-labelledby': 'us-caveman-title' },
        h('h4', { id: 'us-caveman-title' }, t('cavemanTitle')),
        h('div', { className: 'us-big-label' }, t('netSaved')),
        h('div', { className: `us-big${negative ? ' us-negative' : ''}` }, compact(all.estimatedNetSavedTokens)),
        h(FactList, {
          items: [
            [t('replies'), compact(all.requests)],
            [t('grossSaved'), compact(all.estimatedGrossSavedTokens)],
            [t('inputTokens'), compact(all.inputTokens)],
            [t('outputTokens'), compact(all.outputTokens)],
            [t('cacheRead'), compact(all.cacheReadTokens)],
            [t('overhead'), compact(all.cavemanOverheadTokens)],
          ],
        }),
        h('p', { className: 'us-note' }, t('estimateNote')),
        negative && h('p', { className: 'us-note' }, t('negativeNet')),
      )
    }

    function RtkCard({ rtk, t }) {
      const gain = rtk.gain
      const scoped = rtk.scoped
      const official = gain && gain.ok === true
        ? h(FactList, {
            items: [
              [t('commands'), compact(gain.summary.total_commands)],
              [t('rtkSaved'), compact(gain.summary.total_saved)],
              [t('rtkAvg'), `${Number(gain.summary.avg_savings_pct).toFixed(1)}%`],
            ],
          })
        : h('p', { className: 'us-note' }, `${t('unavailable')}${gain?.error ? ` (${gain.error})` : ''}.`)
      return h('section', { className: 'us-card', 'aria-labelledby': 'us-rtk-title' },
        h('h4', { id: 'us-rtk-title' }, t('rtkTitle')),
        h('p', { className: 'us-scope' }, t('rtkOfficial')),
        official,
        h('p', { className: 'us-scope', style: { marginTop: '12px' } }, t('rtkScoped')),
        h('div', { className: 'us-big' }, compact(scoped.estimatedSavedTokens)),
        h('div', { className: 'us-big-label' }, t('estTokens')),
        h(FactList, {
          items: [
            [t('applied'), `${compact(scoped.applied)} / ${compact(scoped.attempts)}`],
            [t('bytesSaved'), compact(scoped.savedBytes)],
            [t('fallbacks'), compact(scoped.fallback)],
          ],
        }),
        h('p', { className: 'us-note' }, t('byteNote')),
      )
    }

    function SavingsBody({ rpc, t }) {
      const [state, setState] = useState({ status: 'loading', value: null, error: '' })
      const load = useCallback(async kind => {
        setState(previous => ({ ...previous, status: kind }))
        try {
          const value = rpcValue(await rpc.call(RPC_PATH, 'stats', {}, undefined))
          setState({ status: 'ready', value, error: '' })
        } catch (error) {
          setState({ status: 'error', value: null, error: error?.message || '' })
        }
      }, [rpc])
      useEffect(() => { void load('loading') }, [load])
      const isError = state.status === 'error'

      if (state.status === 'loading' && state.value === null) {
        return h('div', { className: 'us-section', 'data-ultra-saver': 'loading' },
          h('style', null, CSS),
          h('h3', { className: 'us-title' }, t('heading')),
          h('div', { className: 'us-status', role: 'status' }, t('loading')),
        )
      }
      const busy = state.status === 'loading' || state.status === 'ready' && state.value === null
      return h('section', { className: 'us-section', 'data-ultra-saver': state.status === 'error' ? 'error' : 'ready' },
        h('style', null, CSS),
        h('div', { className: 'us-head' },
          h('div', null,
            h('h3', { className: 'us-title' }, t('heading')),
            h('p', { className: 'us-sub' }, t('subtitle')),
          ),
          h('button', {
            type: 'button',
            className: 'us-refresh',
            disabled: busy,
            onClick: () => { void load('loading') },
          }, state.status === 'loading' ? t('refreshing') : t('refresh')),
        ),
        isError && h('div', { className: 'us-error', role: 'alert' },
          h('div', null,
            h('span', null, t('error')),
            h('div', { className: 'us-detail' }, state.error),
          ),
          h('button', {
            type: 'button',
            className: 'us-refresh',
            onClick: () => { void load('loading') },
          }, t('retry')),
        ),
        state.value !== null && !isError && h(React.Fragment, null,
          h('p', { className: 'us-scope', style: { marginTop: '9px' } },
            `${t('since')} ${new Date(state.value.startedAt).toLocaleString()} · ${t('updated')} ${new Date(state.value.generatedAt).toLocaleString()}`),
          h('div', { className: 'us-grid' },
            h(CavemanCard, { caveman: state.value.caveman, t }),
            h(RtkCard, { rtk: state.value.rtk, t }),
          ),
        ),
      )
    }

    function UltraSaverSection({ subject, rpc, t }) {
      if (!isOurSubject(subject)) return null
      return h(SavingsBody, { rpc, t })
    }

    return {
      inject: ['slots', 'connection', 'locale'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        const rpc = ctx.connection.rpc
        const Section = props => h(UltraSaverSection, { ...props, rpc, t })
        ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'ultra-saver: client dictionaries')
        ctx.effect(() => ctx.slots.inject('plugins.detail.section', () => ctx.slots.register({
          name: 'plugins.detail.section',
          id: 'ultra-saver-savings',
          order: 30,
          label: () => t('heading'),
        }, Section)), 'ultra-saver: savings section')
      },
      __test: { isOurSubject, compact, rpcValue, CavemanCard, RtkCard, SavingsBody, UltraSaverSection },
    }
  },
})
