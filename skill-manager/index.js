/**
 * Session-scoped skill availability for DeepSeek Harness.
 *
 * Each live Agent gets one low-rank provider in its own scope. Disabled names
 * are represented there by non-invocable placeholders, so they shadow the real
 * catalog entry for that Agent only. The shipped skill tool then notices the
 * changed catalog by digest and publishes its normal replacement catalog.
 */

export const name = 'skill-manager'
export const inject = ['agents', 'skills', 'storageDomain', 'connection', 'workingDirectory']

const PROVIDER_NAME = 'skill-manager'
const COVERED_RANK = -1_000_000_000
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

/** Validate one stored per-session record at the storage-domain boundary. */
const sessionRecordSchema = {
  parse(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value) || !Array.isArray(value.disabled)) {
      throw new TypeError('skill-manager: invalid session record')
    }
    const unique = new Set()
    for (const item of value.disabled) {
      if (typeof item !== 'string' || !SKILL_NAME.test(item)) {
        throw new TypeError('skill-manager: invalid skill name in session record')
      }
      unique.add(item)
    }
    return { disabled: [...unique].sort(compareNames) }
  },
}

/** The durable sidecar domain: no session events and no model-visible content of its own. */
export const sessionDomainSpec = {
  name: 'skill_manager',
  version: 1,
  layout: 'per-record',
  tables: { sessions: { valueSchema: sessionRecordSchema } },
}

class RequestError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

function compareNames(left, right) {
  return left < right ? -1 : left > right ? 1 : 0
}

function summaryOf(skill) {
  return {
    name: skill.name,
    description: skill.description,
    source: skill.source,
    provider: skill.provider,
    modelInvocable: skill.invocation.modelInvocable,
    userInvocable: skill.invocation.userInvocable,
  }
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function rpcFailure(status, error) {
  const code = status === 400 ? 'skill-manager/bad-request'
    : status === 403 ? 'skill-manager/forbidden'
      : status === 404 ? 'skill-manager/not-found'
        : 'skill-manager/internal'
  return { ok: false, error: { code, message: messageOf(error), details: {} } }
}

/**
 * Install the Host side of the skill manager.
 * @param {import('@deepseek-ai/cordis').Context} ctx Host plugin context.
 * @returns {Promise<void>} resolves after the domain is open and live Agents are attached.
 */
export async function apply(ctx) {
  const domain = await ctx.storageDomain.open(sessionDomainSpec)
  ctx.effect(() => () => domain.close(), 'skill-manager: close storage domain')
  const records = domain.table('sessions')

  /** @type {Map<string, ReturnType<typeof createAgentState>>} */
  const states = new Map()

  /** Find the same skill view the shipped skill tool sees for this Agent. */
  const lookupFor = async (agent) => {
    const host = ctx.workingDirectory.host(agent.session)
    if (host === undefined) {
      return { cwd: await ctx.workingDirectory.ensure(agent), scope: agent }
    }
    return { cwd: host.cwd, host: host.id, scope: agent }
  }

  function createAgentState(agent) {
    return {
      agent,
      disabled: new Set(),
      originals: new Map(),
      providerDispose: undefined,
      control: undefined,
      disposed: false,
      queue: Promise.resolve(),
    }
  }

  /** Apply the current disabled set to the Agent-scoped skill registry. */
  function syncProvider(state) {
    if (state.disposed) return
    if (state.disabled.size === 0) {
      const dispose = state.providerDispose
      state.providerDispose = undefined
      state.control = undefined
      if (dispose !== undefined) dispose()
      return
    }
    if (state.providerDispose !== undefined) {
      state.control?.invalidate()
      return
    }
    // A service read through the Agent's own context binds its calling layer
    // to that Agent without adding another injection declaration to its fiber.
    const agentSkills = state.agent.ctx.get('skills')
    if (agentSkills === undefined) throw new Error('skill-manager: skill registry is not available for this Agent')
    const dispose = agentSkills.registerProvider((control) => {
      if (state.disposed) throw new Error('skill-manager: Agent scope is disposed')
      state.control = control
      return {
        name: PROVIDER_NAME,
        list: async () => ({
          complete: true,
          candidates: [...state.disabled].sort(compareNames).map((skillName) => {
            const original = state.originals.get(skillName)
            return {
              name: skillName,
              description: original?.description || 'Disabled for this session.',
              source: original?.source || 'custom',
              provider: PROVIDER_NAME,
              invocation: { modelInvocable: false, userInvocable: false },
              rank: COVERED_RANK,
              locator: { skillManagerDisabled: true, name: skillName },
            }
          }),
        }),
        get: async () => undefined,
      }
    })
    state.providerDispose = dispose
  }

  function dropProvider(state) {
    const dispose = state.providerDispose
    state.providerDispose = undefined
    state.control = undefined
    if (dispose !== undefined) dispose()
  }

  /** Attach an Agent, restoring its saved names before its first managed step. */
  async function attach(agent) {
    const existing = states.get(agent.id)
    if (existing !== undefined && existing.agent === agent && !existing.disposed) return existing

    const state = createAgentState(agent)
    const saved = records.get(agent.id)
    if (saved !== undefined) state.disabled = new Set(saved.disabled)
    states.set(agent.id, state)

    // Capture the real summaries before installing the overlay. Without this
    // snapshot a restored disabled skill would have no description in the UI.
    if (state.disabled.size > 0) {
      try {
        const snapshot = await ctx.skills.snapshot(await lookupFor(agent))
        for (const skill of snapshot.skills) {
          if (skill.provider === PROVIDER_NAME || !state.disabled.has(skill.name)) continue
          state.originals.set(skill.name, summaryOf(skill))
        }
      } catch (error) {
        ctx.logger.warn(`skill-manager: could not read skill metadata for ${agent.id}: ${messageOf(error)}`)
      }
    }
    if (state.disposed) return state
    syncProvider(state)
    return state
  }

  function detach(agent) {
    const state = states.get(agent.id)
    if (state === undefined || state.agent !== agent) return
    state.disposed = true
    states.delete(agent.id)
    dropProvider(state)
  }

  function enqueue(state, task) {
    const result = state.queue.then(task, task)
    state.queue = result.then(() => undefined, () => undefined)
    return result
  }

  async function describe(state) {
    const snapshot = await ctx.skills.snapshot(await lookupFor(state.agent))
    const skills = []
    const listed = new Set()

    for (const skill of snapshot.skills) {
      if (skill.provider === PROVIDER_NAME) continue
      listed.add(skill.name)
      skills.push({ ...summaryOf(skill), enabled: true, known: true })
    }
    for (const skillName of state.disabled) {
      if (listed.has(skillName)) continue
      const original = state.originals.get(skillName)
      skills.push(original === undefined
        ? { name: skillName, description: '', source: 'custom', provider: '', modelInvocable: false, userInvocable: false, enabled: false, known: false }
        : { ...original, enabled: false, known: true })
    }
    skills.sort((left, right) => compareNames(left.name, right.name))

    return {
      sessionId: state.agent.id,
      skills,
      enabledCount: skills.reduce((count, skill) => count + Number(skill.enabled), 0),
      disabledCount: state.disabled.size,
      incomplete: !snapshot.complete,
    }
  }

  async function toggle(agent, skillName, enabled) {
    const state = states.get(agent.id)
    if (state === undefined || state.disposed) throw new RequestError(404, 'This session is not active on the Host.')
    return enqueue(state, async () => {
      if (state.disposed) throw new RequestError(404, 'This session is no longer active on the Host.')
      const isDisabled = state.disabled.has(skillName)
      if (isDisabled === !enabled) return

      let nextDisabled
      let nextOriginals
      if (enabled) {
        nextDisabled = new Set(state.disabled)
        nextDisabled.delete(skillName)
        nextOriginals = new Map(state.originals)
        nextOriginals.delete(skillName)
      } else {
        const snapshot = await ctx.skills.snapshot(await lookupFor(agent))
        const skill = snapshot.skills.find(item => item.name === skillName && item.provider !== PROVIDER_NAME)
        if (skill === undefined) throw new RequestError(404, `Skill "${skillName}" is not currently available in this session.`)
        nextDisabled = new Set(state.disabled)
        nextDisabled.add(skillName)
        nextOriginals = new Map(state.originals)
        nextOriginals.set(skillName, summaryOf(skill))
      }

      const previousDisabled = state.disabled
      const previousOriginals = state.originals
      const nextSorted = [...nextDisabled].sort(compareNames)
      await records.put(agent.id, { disabled: nextSorted })
      try {
        state.disabled = nextDisabled
        state.originals = nextOriginals
        syncProvider(state)
      } catch (error) {
        state.disabled = previousDisabled
        state.originals = previousOriginals
        try {
          await records.put(agent.id, { disabled: [...previousDisabled].sort(compareNames) })
        } catch (rollbackError) {
          ctx.logger.warn(`skill-manager: could not roll back the saved record for ${agent.id}: ${messageOf(rollbackError)}`)
        }
        syncProvider(state)
        throw error
      }
    })
  }

  function liveAgent(sessionId) {
    if (typeof sessionId !== 'string' || sessionId.length === 0 || sessionId.length > 512) {
      throw new RequestError(400, 'A valid sessionId is required.')
    }
    const agent = ctx.agents.get(sessionId)
    if (agent === undefined) throw new RequestError(404, 'This session is not active on the Host.')
    return agent
  }

  function requireOwner(peer) {
    if (peer?.principal?.kind !== 'owner') throw new RequestError(403, 'Only the local Host owner can manage skills.')
  }

  async function stateResponse(agent) {
    const state = states.get(agent.id)
    if (state === undefined || state.disposed) throw new RequestError(404, 'This session is not active on the Host.')
    await state.queue
    return describe(state)
  }

  /**
   * One transport-independent Connection RPC channel, so the same calls work
   * from the served browser page and the Desktop app's private carrier.
   */
  const rpcDispose = ctx.connection.rpc.handle('/skill-manager', async (endpoint, payload, _signal, peer) => {
    try {
      requireOwner(peer)
      if (!isRecord(payload)) throw new RequestError(400, 'The request payload must be an object.')
      if (endpoint === 'state') {
        const agent = liveAgent(payload.sessionId)
        return { ok: true, value: await stateResponse(agent) }
      }
      if (endpoint === 'toggle') {
        if (typeof payload.name !== 'string' || !SKILL_NAME.test(payload.name)) throw new RequestError(400, 'Invalid skill name.')
        if (typeof payload.enabled !== 'boolean') throw new RequestError(400, 'enabled must be a boolean.')
        const agent = liveAgent(payload.sessionId)
        await toggle(agent, payload.name, payload.enabled)
        return { ok: true, value: await stateResponse(agent) }
      }
      throw new RequestError(404, 'Unknown skill-manager operation.')
    } catch (error) {
      const status = error instanceof RequestError ? error.status : 500
      if (status === 500) ctx.logger.warn(`skill-manager: ${endpoint} request failed: ${messageOf(error)}`)
      return rpcFailure(status, error)
    }
  })
  ctx.effect(() => rpcDispose, 'skill-manager: Connection RPC channel')

  // Listen before attaching existing Agents so an Agent created while this
  // asynchronous setup runs cannot slip between the two groups.
  ctx.on('agent/created', async ({ agent }) => {
    try {
      await attach(agent)
    } catch (error) {
      ctx.logger.warn(`skill-manager: could not attach ${agent.id}: ${messageOf(error)}`)
    }
  })
  ctx.on('agent/disposed', ({ agent }) => { detach(agent) })

  ctx.effect(() => () => {
    for (const state of states.values()) {
      state.disposed = true
      dropProvider(state)
    }
    states.clear()
  }, 'skill-manager: release Agent overlays')

  for (const agent of ctx.agents.list()) {
    try {
      await attach(agent)
    } catch (error) {
      ctx.logger.warn(`skill-manager: could not attach ${agent.id}: ${messageOf(error)}`)
    }
  }
}

function messageOf(error) {
  try {
    return error instanceof Error ? error.message : String(error)
  } catch {
    return 'unknown error'
  }
}
