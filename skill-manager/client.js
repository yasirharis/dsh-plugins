window.__ModuleLoader__.load({
  id: '@local/skill-manager',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    const ID = '@local/skill-manager'
    const KIND = 'skill-manager'
    const NS = 'skillManager'

    const en = {
      tabTitle: 'Skills',
      guideTitle: 'Skills',
      guideDescription: 'Enable or disable this session\'s skills.',
      heading: 'Skills',
      intro: 'Choose which skills this session can discover and load.',
      enabledLower: 'enabled',
      disabledLower: 'disabled',
      shown: 'shown',
      refresh: 'Refresh',
      refreshBusy: 'Refreshing…',
      searchPlaceholder: 'Filter skills',
      searchLabel: 'Filter skills',
      loading: 'Loading skills…',
      emptyTitle: 'No skills found',
      emptyDescription: 'No skills are available in this session yet.',
      noMatches: 'No skills match your filter.',
      clearFilter: 'Clear filter',
      manualOnly: 'Manual only',
      notAvailable: 'Not currently available',
      disabledNotFound: 'This skill is disabled for this session, but its source is not currently offering it.',
      saving: 'Saving…',
      saved: 'Skill availability saved.',
      retry: 'Retry',
      dismiss: 'Dismiss',
      loadFailed: 'Could not load skills.',
      refreshFailed: 'Could not refresh skills. Showing the last loaded list.',
      toggleFailed: 'Could not change the skill. The previous state is unchanged.',
      note: 'Changes apply from the next model step. A skill already loaded earlier stays in this conversation.',
      incomplete: 'Some skill sources could not be checked. The list may be missing skills.',
      sourceBundled: 'Bundled',
      sourceUser: 'User',
      sourceProject: 'Project',
      sourceRuntime: 'Runtime',
      sourceCustom: 'Custom',
      sourcePlugin: 'Plugin',
      switchOffHint: 'Turn off this skill',
      switchOnHint: 'Turn on this skill',
    }

    const zh = {
      tabTitle: '技能',
      guideTitle: '技能',
      guideDescription: '启用或停用此会话的技能。',
      heading: '技能',
      intro: '选择此会话可以发现和加载的技能。',
      enabledLower: '已启用',
      disabledLower: '已停用',
      shown: '项匹配',
      refresh: '刷新',
      refreshBusy: '正在刷新…',
      searchPlaceholder: '筛选技能',
      searchLabel: '筛选技能',
      loading: '正在加载技能…',
      emptyTitle: '未找到技能',
      emptyDescription: '此会话暂时没有可用的技能。',
      noMatches: '没有符合筛选条件的技能。',
      clearFilter: '清除筛选',
      manualOnly: '仅限手动',
      notAvailable: '当前不可用',
      disabledNotFound: '此技能已在本会话停用，但其来源当前未提供它。',
      saving: '正在保存…',
      saved: '技能状态已保存。',
      retry: '重试',
      dismiss: '忽略',
      loadFailed: '无法加载技能。',
      refreshFailed: '无法刷新技能，当前显示上次加载的列表。',
      toggleFailed: '无法更改该技能，之前的状态保持不变。',
      note: '更改会在下一步模型调用时生效。此前已加载到对话中的技能内容会保留。',
      incomplete: '部分技能来源无法检查，列表可能不完整。',
      sourceBundled: '内置',
      sourceUser: '用户',
      sourceProject: '项目',
      sourceRuntime: '运行时',
      sourceCustom: '自定义',
      sourcePlugin: '插件',
      switchOffHint: '停用此技能',
      switchOnHint: '启用此技能',
    }

    const SOURCE_KEYS = {
      'bundled': 'sourceBundled',
      'user-dsh': 'sourceUser',
      'user-agents': 'sourceUser',
      'project-dsh': 'sourceProject',
      'project-agents': 'sourceProject',
      'runtime': 'sourceRuntime',
      'custom': 'sourceCustom',
    }

    const CSS = `
.sm-page { box-sizing: border-box; height: 100%; overflow: auto; padding: 18px 18px 28px; color: var(--dsw-alias-label-primary); font-family: inherit; font-size: 13px; line-height: 1.45; }
.sm-header { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.sm-title { margin: 0; font-size: 18px; font-weight: 600; letter-spacing: -0.01em; }
.sm-subtitle { margin: 4px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; }
.sm-refresh { flex: none; border: 1px solid var(--dsw-alias-border-l1); border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary); padding: 5px 10px; font: inherit; font-size: 12px; cursor: pointer; }
.sm-refresh:hover:not(:disabled) { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.sm-refresh:disabled { opacity: 0.6; cursor: default; }
.sm-search-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 16px; }
.sm-search { box-sizing: border-box; flex: 1 1 170px; min-width: 130px; height: 34px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 10px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); padding: 0 10px; font: inherit; outline: none; }
.sm-search::placeholder { color: var(--dsw-alias-label-secondary); }
.sm-search:focus-visible { border-color: var(--dsw-alias-brand-primary); box-shadow: 0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent); }
.sm-count { color: var(--dsw-alias-label-secondary); font-size: 12px; white-space: nowrap; }
.sm-note { margin: 12px 0 0; padding: 9px 10px; border-radius: 9px; background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-size: 12px; }
.sm-banner { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; margin-top: 12px; padding: 9px 10px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 9px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font-size: 12px; }
.sm-banner-warn { border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 45%, var(--dsw-alias-border-l1)); }
.sm-banner-error { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 50%, var(--dsw-alias-border-l1)); }
.sm-banner-text { min-width: 0; overflow-wrap: anywhere; }
.sm-banner-detail { margin-top: 2px; color: var(--dsw-alias-label-secondary); font-size: 11px; }
.sm-link-btn { flex: none; border: 0; padding: 0 2px; background: transparent; color: var(--dsw-alias-brand-primary); font: inherit; text-decoration: underline; text-underline-offset: 2px; cursor: pointer; }
.sm-link-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; border-radius: 4px; }
.sm-link-btn:disabled { opacity: 0.55; cursor: default; text-decoration: none; }
.sm-list { display: flex; flex-direction: column; gap: 8px; list-style: none; margin: 12px 0 0; padding: 0; }
.sm-card { display: flex; align-items: flex-start; gap: 12px; padding: 11px 12px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); }
.sm-copy { flex: 1; min-width: 0; }
.sm-name { color: var(--dsw-alias-label-primary); font-size: 13px; font-weight: 600; overflow-wrap: anywhere; }
.sm-desc { margin: 3px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; overflow-wrap: anywhere; }
.sm-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 7px; }
.sm-badge { display: inline-flex; align-items: center; border: 1px solid var(--dsw-alias-border-l1); border-radius: 999px; background: var(--dsw-alias-bg-layer-2); padding: 1px 7px; color: var(--dsw-alias-label-secondary); font-size: 11px; line-height: 1.5; }
.sm-saving { color: var(--dsw-alias-label-secondary); font-size: 11px; }
.sm-switch { position: relative; box-sizing: border-box; flex: none; width: 36px; height: 20px; margin-top: 1px; padding: 0; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; background: var(--dsw-alias-bg-layer-2); cursor: pointer; transition: background-color 120ms ease, border-color 120ms ease; }
.sm-thumb { position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: var(--dsw-alias-label-secondary); transition: transform 120ms ease, background-color 120ms ease; }
.sm-switch[aria-checked="true"] { border-color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-brand-primary); }
.sm-switch[aria-checked="true"] .sm-thumb { transform: translateX(16px); background: var(--dsw-alias-bg-base); }
.sm-switch:disabled { opacity: 0.55; cursor: default; }
.sm-switch:focus-visible, .sm-refresh:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.sm-empty { margin-top: 12px; padding: 28px 16px; border: 1px dashed var(--dsw-alias-border-l2); border-radius: 12px; text-align: center; }
.sm-empty-title { margin: 0; font-size: 13px; font-weight: 600; }
.sm-empty-text { margin: 4px 0 0; color: var(--dsw-alias-label-secondary); font-size: 12px; }
.sm-loading { padding: 28px 16px; color: var(--dsw-alias-label-secondary); text-align: center; }
.sm-empty .sm-link-btn { display: inline-block; margin-top: 8px; }
.sm-sr { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
@media (prefers-reduced-motion: reduce) { .sm-switch, .sm-thumb { transition: none; } }
@media (pointer: coarse) { .sm-search { font-size: 16px; } }
`

    function sourceLabel(skill, t) {
      const key = SOURCE_KEYS[skill.source] || (skill.provider === 'skill-manager' ? 'sourceCustom' : 'sourcePlugin')
      return t(key)
    }

    function rpcValue(result) {
      if (result && result.ok === true) return result.value
      const message = result && result.error && typeof result.error.message === 'string'
        ? result.error.message
        : 'The Host could not complete the skill-manager request.'
      throw new Error(message)
    }

    async function fetchState(rpc, sessionId) {
      return rpcValue(await rpc.call('/skill-manager', 'state', { sessionId }, undefined))
    }

    async function saveSkillState(rpc, sessionId, skillName, enabled) {
      return rpcValue(await rpc.call('/skill-manager', 'toggle', { sessionId, name: skillName, enabled }, undefined))
    }

    function GuideIcon({ size = 18, ...props }) {
      return h('svg', {
        viewBox: '0 0 18 18',
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.35,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        ...props,
      },
        h('rect', { x: 2.2, y: 3, width: 10.2, height: 12, rx: 2 }),
        h('path', { d: 'M5.2 6.25h4.2M5.2 9h4.2M5.2 11.75h2.4' }),
        h('path', { d: 'M14.25 5.1v7.65a1.8 1.8 0 0 1-1.8 1.8H5.2' }),
      )
    }

    function Switch({ skill, busy, disabled, onToggle, t }) {
      const hint = skill.enabled ? t('switchOffHint') : t('switchOnHint')
      return h('button', {
        type: 'button',
        role: 'switch',
        className: 'sm-switch',
        'aria-checked': skill.enabled,
        'aria-label': skill.name,
        'aria-busy': busy,
        title: hint,
        disabled,
        'data-skill-switch': skill.name,
        'data-enabled': String(skill.enabled),
        onClick: () => onToggle(skill),
      }, h('span', { className: 'sm-thumb', 'aria-hidden': true }))
    }

    function Banner({ kind, message, detail, actionLabel, onAction, actionDisabled, onDismiss, dismissLabel }) {
      const className = kind === 'error' ? 'sm-banner sm-banner-error' : kind === 'warn' ? 'sm-banner sm-banner-warn' : 'sm-banner'
      return h('div', { className, role: kind === 'error' ? 'alert' : 'status' },
        h('div', { className: 'sm-banner-text' },
          message,
          detail ? h('div', { className: 'sm-banner-detail' }, detail) : null,
        ),
        actionLabel !== undefined
          ? h('button', { type: 'button', className: 'sm-link-btn', disabled: actionDisabled, onClick: onAction }, actionLabel)
          : onDismiss !== undefined
            ? h('button', { type: 'button', className: 'sm-link-btn', onClick: onDismiss }, dismissLabel)
            : null,
      )
    }

    function SkillsPanel(props) {
      const { sessionId, t, rpc } = props
      const [view, setView] = useState(null)
      const [loading, setLoading] = useState(true)
      const [refreshing, setRefreshing] = useState(false)
      const [loadError, setLoadError] = useState(null)
      const [loadErrorDetail, setLoadErrorDetail] = useState('')
      const [actionError, setActionError] = useState('')
      const [actionErrorDetail, setActionErrorDetail] = useState('')
      const [busyName, setBusyName] = useState(null)
      const [query, setQuery] = useState('')
      const [announcement, setAnnouncement] = useState('')
      const requestId = useRef(0)
      const toggleId = useRef(0)
      const sessionRef = useRef(sessionId)
      const busyRef = useRef(null)
      sessionRef.current = sessionId

      const load = useCallback(async (kind) => {
        const mine = ++requestId.current
        const sid = sessionId
        setLoadError(null)
        setLoadErrorDetail('')
        if (kind === 'initial') {
          setLoading(true)
        } else if (kind === 'refresh') {
          setRefreshing(true)
          setActionError('')
          setActionErrorDetail('')
        }
        try {
          const next = await fetchState(rpc, sid)
          if (mine !== requestId.current || sessionRef.current !== sid) return
          setView(next)
          setLoadError(null)
          setLoadErrorDetail('')
        } catch (error) {
          if (mine !== requestId.current || sessionRef.current !== sid || (error && error.name === 'AbortError')) return
          setLoadError(kind === 'initial' ? t('loadFailed') : t('refreshFailed'))
          setLoadErrorDetail(error && error.message ? error.message : '')
        } finally {
          if (mine === requestId.current) {
            setLoading(false)
            setRefreshing(false)
          }
        }
      }, [sessionId, t, rpc])

      useEffect(() => {
        setView(null)
        setQuery('')
        setActionError('')
        setActionErrorDetail('')
        setLoadErrorDetail('')
        setAnnouncement('')
        setBusyName(null)
        busyRef.current = null
        void load('initial')
        return () => { requestId.current += 1 }
      }, [load])

      useEffect(() => {
        if (view === null) return undefined
        const refreshOnReturn = () => {
          if (document.visibilityState === 'visible' && busyRef.current === null && !refreshing) {
            void load('background')
          }
        }
        window.addEventListener('focus', refreshOnReturn)
        document.addEventListener('visibilitychange', refreshOnReturn)
        return () => {
          window.removeEventListener('focus', refreshOnReturn)
          document.removeEventListener('visibilitychange', refreshOnReturn)
        }
      }, [view, load, refreshing])

      const toggle = useCallback(async (skill) => {
        if (busyRef.current !== null) return
        const sid = sessionId
        requestId.current += 1
        const token = { sessionId: sid, name: skill.name, id: ++toggleId.current }
        busyRef.current = token
        setBusyName(skill.name)
        setActionError('')
        setActionErrorDetail('')
        try {
          const next = await saveSkillState(rpc, sid, skill.name, !skill.enabled)
          if (sessionRef.current !== sid) return
          setView(next)
          setLoadError(null)
          setAnnouncement(`${skill.name}: ${skill.enabled ? t('disabledLower') : t('enabledLower')} — ${t('saved')}`)
        } catch (error) {
          if (sessionRef.current !== sid) return
          setActionError(t('toggleFailed'))
          setActionErrorDetail(error && error.message ? error.message : '')
        } finally {
          if (busyRef.current === token) {
            busyRef.current = null
            setBusyName(null)
          }
        }
      }, [sessionId, t, rpc])

      const filtered = useMemo(() => {
        if (view === null) return []
        const needle = query.trim().toLowerCase()
        if (needle.length === 0) return view.skills
        return view.skills.filter((skill) => {
          return [skill.name, skill.description, skill.provider, sourceLabel(skill, t)]
            .some(value => typeof value === 'string' && value.toLowerCase().includes(needle))
        })
      }, [view, query, t])

      const total = view === null ? 0 : view.skills.length
      const anyBusy = busyName !== null
      const hasFilter = query.trim() !== ''
      const header = h('header', { className: 'sm-header' },
        h('div', null,
          h('h2', { className: 'sm-title' }, t('heading')),
          h('p', { className: 'sm-subtitle' }, t('intro')),
        ),
        h('button', {
          type: 'button',
          className: 'sm-refresh',
          disabled: loading || refreshing || anyBusy,
          onClick: () => { void load('refresh') },
        }, refreshing ? t('refreshBusy') : t('refresh')),
      )

      if (loading && view === null) {
        return h('div', { className: 'sm-page', 'data-skill-manager': 'loading', 'aria-busy': true },
          h('style', null, CSS),
          header,
          h('div', { className: 'sm-loading', role: 'status' }, t('loading')),
        )
      }

      const banners = []
      if (loadError !== null) {
        banners.push(h(Banner, {
          key: 'load-error', kind: 'error', message: loadError, detail: loadErrorDetail, actionLabel: t('retry'),
          actionDisabled: loading || refreshing || anyBusy,
          onAction: () => { void load(view === null ? 'initial' : 'refresh') },
        }))
      }
      if (actionError !== '') {
        banners.push(h(Banner, {
          key: 'action-error', kind: 'error', message: actionError, detail: actionErrorDetail,
          onDismiss: () => { setActionError(''); setActionErrorDetail('') },
          dismissLabel: t('dismiss'),
        }))
      }
      if (view !== null && view.incomplete) {
        banners.push(h(Banner, { key: 'incomplete', kind: 'warn', message: t('incomplete') }))
      }

      let content
      if (view === null) {
        content = null
      } else if (view.skills.length === 0) {
        content = h('div', { className: 'sm-empty' },
          h('p', { className: 'sm-empty-title' }, t('emptyTitle')),
          h('p', { className: 'sm-empty-text' }, t('emptyDescription')),
        )
      } else if (filtered.length === 0) {
        content = h('div', { className: 'sm-empty' },
          h('p', { className: 'sm-empty-title' }, t('noMatches')),
          h('button', { type: 'button', className: 'sm-link-btn', onClick: () => setQuery('') }, t('clearFilter')),
        )
      } else {
        const items = filtered.map(skill => {
          const busy = busyName === skill.name
          const sourceText = sourceLabel(skill, t)
          const showSource = skill.known !== false
          const availability = skill.known === false
            ? t('notAvailable')
            : !skill.modelInvocable
              ? (skill.userInvocable ? t('manualOnly') : t('notAvailable'))
              : null
          const description = skill.known === false
            ? t('disabledNotFound')
            : skill.description
          return h('li', { key: skill.name },
            h('div', { className: 'sm-card', 'data-skill-card': skill.name, 'data-enabled': String(skill.enabled) },
              h('div', { className: 'sm-copy' },
                h('div', { className: 'sm-name' }, skill.name),
                description !== '' && h('p', { className: 'sm-desc', title: description }, description),
                h('div', { className: 'sm-meta' },
                  showSource && h('span', { className: 'sm-badge' }, sourceText),
                  availability !== null && h('span', { className: 'sm-badge' }, availability),
                  busy && h('span', { className: 'sm-saving', role: 'status' }, t('saving')),
                ),
              ),
              h(Switch, { skill, busy, disabled: anyBusy || refreshing, onToggle: toggle, t }),
            ),
          )
        })
        content = h('ul', { className: 'sm-list', 'aria-label': t('heading') }, items)
      }

      return h('div', { className: 'sm-page', 'data-skill-manager': loading ? 'loading' : 'ready' },
        h('style', null, CSS),
        header,
        view !== null && h(React.Fragment, null,
          h('div', { className: 'sm-search-row' },
            h('input', {
              type: 'search',
              className: 'sm-search',
              value: query,
              onChange: event => setQuery(event.target.value),
              placeholder: t('searchPlaceholder'),
              'aria-label': t('searchLabel'),
              autoComplete: 'off',
              spellCheck: false,
            }),
            h('span', { className: 'sm-count' },
              `${view.enabledCount} / ${total} ${t('enabledLower')}`
              + (hasFilter ? ` · ${filtered.length} ${t('shown')}` : ''),
            ),
          ),
          h('p', { className: 'sm-note' }, t('note')),
        ),
        banners,
        content,
        h('span', { className: 'sm-sr', role: 'status', 'aria-live': 'polite' }, announcement),
      )
    }

    return {
      inject: ['slots', 'locale', 'sidebarRightTabs', 'connection'],
      apply(ctx) {
        const t = ctx.locale.bind(NS)
        const rpc = ctx.connection.rpc
        const SkillsTab = props => h(SkillsPanel, { ...props, rpc })
        ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'skill-manager: dictionaries')
        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: ID,
          kind: KIND,
          priority: 'extension',
          title: () => t('tabTitle'),
          guide: [{
            id: 'skills',
            order: 18,
            title: () => t('guideTitle'),
            description: () => t('guideDescription'),
            icon: GuideIcon,
          }],
        }), 'skill-manager: right sidebar tab type')
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: ID,
          locale: NS,
        }, SkillsTab)), 'skill-manager: right sidebar tab body')
      },
    }
  },
})
