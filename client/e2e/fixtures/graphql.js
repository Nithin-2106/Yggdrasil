// A tiny GraphQL executor for the AniList stub: parses the query the app
// sends and projects it onto plain JS objects. A field's value may be a
// function of its arguments (e.g. `media(search: $q)`), so one fake data
// model answers every query shape the app uses, aliases and fragments
// included. Not a validator: unknown fields resolve to null and are reported
// through `onMissing`, so a new field the app starts asking for shows up.

const PUNCT = new Set(['{', '}', '(', ')', '[', ']', ':', '!', '$', '=', '@', '|', '&'])

function tokenize(src) {
  const tokens = []
  let i = 0
  while (i < src.length) {
    const ch = src[i]
    if (/[\s,\uFEFF]/.test(ch)) { i++; continue }
    if (ch === '#') { while (i < src.length && src[i] !== '\n') i++; continue }
    if (src.startsWith('...', i)) { tokens.push({ t: 'p', v: '...' }); i += 3; continue }
    if (PUNCT.has(ch)) { tokens.push({ t: 'p', v: ch }); i++; continue }
    if (src.startsWith('"""', i)) {
      const end = src.indexOf('"""', i + 3)
      tokens.push({ t: 's', v: src.slice(i + 3, end) })
      i = end + 3
      continue
    }
    if (ch === '"') {
      let j = i + 1, out = ''
      while (src[j] !== '"') {
        if (src[j] === '\\') { out += JSON.parse(`"${src.slice(j, j + 2)}"`); j += 2 } else out += src[j++]
      }
      tokens.push({ t: 's', v: out })
      i = j + 1
      continue
    }
    const num = src.slice(i).match(/^-?\d+(\.\d+)?([eE][+-]?\d+)?/)
    if (num) { tokens.push({ t: 'n', v: Number(num[0]) }); i += num[0].length; continue }
    const name = src.slice(i).match(/^[_A-Za-z][_0-9A-Za-z]*/)
    if (name) { tokens.push({ t: 'w', v: name[0] }); i += name[0].length; continue }
    throw new Error(`graphql stub: unexpected character ${JSON.stringify(ch)} at ${i}`)
  }
  return tokens
}

export function parse(src) {
  const tokens = tokenize(src)
  let pos = 0
  const peek = () => tokens[pos]
  const next = () => tokens[pos++]
  const is = v => peek() && peek().v === v
  const expect = v => { const tok = next(); if (!tok || tok.v !== v) throw new Error(`graphql stub: expected ${v}`); return tok }

  function value() {
    const tok = next()
    if (tok.v === '$') return { var: next().v }
    if (tok.v === '[') { const list = []; while (!is(']')) list.push(value()); next(); return { list } }
    if (tok.v === '{') {
      const obj = {}
      while (!is('}')) { const k = next().v; expect(':'); obj[k] = value() }
      next()
      return { obj }
    }
    if (tok.t === 's' || tok.t === 'n') return { lit: tok.v }
    if (tok.v === 'true') return { lit: true }
    if (tok.v === 'false') return { lit: false }
    if (tok.v === 'null') return { lit: null }
    return { lit: tok.v } // enum
  }
  function args() {
    const out = {}
    if (!is('(')) return out
    next()
    while (!is(')')) { const k = next().v; expect(':'); out[k] = value() }
    next()
    return out
  }
  function directives() {
    const out = []
    while (is('@')) { next(); out.push({ name: next().v, args: args() }) }
    return out
  }
  function typeRef() {
    if (is('[')) { next(); typeRef(); expect(']') } else next()
    if (is('!')) next()
  }
  function selectionSet() {
    expect('{')
    const sels = []
    while (!is('}')) {
      if (is('...')) {
        next()
        if (is('on')) { next(); next(); const d = directives(); sels.push({ inline: selectionSet(), directives: d }) }
        else if (is('{')) sels.push({ inline: selectionSet(), directives: [] })
        else { const name = next().v; sels.push({ spread: name, directives: directives() }) }
        continue
      }
      let name = next().v, alias = name
      if (is(':')) { next(); name = next().v }
      const a = args()
      const d = directives()
      const sub = is('{') ? selectionSet() : null
      sels.push({ name, alias, args: a, directives: d, sub })
    }
    next()
    return sels
  }

  const doc = { operations: [], fragments: {} }
  while (pos < tokens.length) {
    if (is('{')) { doc.operations.push({ sels: selectionSet() }); continue }
    const kw = next().v
    if (kw === 'fragment') {
      const name = next().v
      expect('on'); next()
      directives()
      doc.fragments[name] = selectionSet()
      continue
    }
    // query / mutation / subscription
    if (peek().t === 'w') next()
    if (is('(')) {
      next()
      while (!is(')')) {
        expect('$'); next(); expect(':'); typeRef()
        if (is('=')) { next(); value() }
        directives()
      }
      next()
    }
    directives()
    doc.operations.push({ sels: selectionSet() })
  }
  return doc
}

function evalValue(v, vars) {
  if ('var' in v) return vars[v.var]
  if ('list' in v) return v.list.map(x => evalValue(x, vars))
  if ('obj' in v) return Object.fromEntries(Object.entries(v.obj).map(([k, x]) => [k, evalValue(x, vars)]))
  return v.lit
}

const evalArgs = (a, vars) => {
  const out = {}
  for (const [k, v] of Object.entries(a)) {
    const val = evalValue(v, vars)
    if (val !== undefined) out[k] = val
  }
  return out
}

function included(directives, vars) {
  for (const d of directives) {
    const cond = evalArgs(d.args, vars).if
    if (d.name === 'include' && !cond) return false
    if (d.name === 'skip' && cond) return false
  }
  return true
}

/**
 * Runs `query` against `root`. Fields are read from the plain objects; a
 * function-valued field is called with (args) first. Fields named in an
 * object's `__last` array (e.g. Page.pageInfo, which depends on the list
 * fetched beside it) are resolved after their siblings.
 */
export function execute(root, query, variables = {}, { onMissing } = {}) {
  const doc = parse(query)

  function flatten(sels, out = []) {
    for (const s of sels) {
      if (!included(s.directives, variables)) continue
      if (s.spread) flatten(doc.fragments[s.spread] || [], out)
      else if (s.inline) flatten(s.inline, out)
      else out.push(s)
    }
    return out
  }

  function resolve(obj, sels, pathName) {
    if (obj === null || obj === undefined) return null
    if (Array.isArray(obj)) return obj.map(o => resolve(o, sels, pathName))
    const fields = flatten(sels)
    const last = new Set(obj.__last || [])
    const order = [...fields.filter(f => !last.has(f.name)), ...fields.filter(f => last.has(f.name))]
    const values = new Map()
    for (const f of order) {
      if (f.name === '__typename') { values.set(f, obj.__typename || null); continue }
      let raw = obj[f.name]
      if (typeof raw === 'function') raw = raw(evalArgs(f.args, variables))
      if (raw === undefined) {
        onMissing?.(`${obj.__typename || pathName}.${f.name}`)
        raw = null
      }
      values.set(f, f.sub ? resolve(raw, f.sub, f.name) : raw)
    }
    const out = {}
    for (const f of fields) {
      // Two selections of one field under one key merge (e.g. via fragments)
      const val = values.get(f)
      if (out[f.alias] && typeof out[f.alias] === 'object' && val && typeof val === 'object' && !Array.isArray(val))
        Object.assign(out[f.alias], val)
      else out[f.alias] = val
    }
    return out
  }

  const op = doc.operations[0]
  return resolve(root, op.sels, 'Query')
}
