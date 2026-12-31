// What Helheim never shows: anything sexual that may involve someone under
// age. TMDB's keywords and a title's own words are both read, and what can't
// be told (no description at all) stays out. Some harmless titles go with
// them; that is the right way round. Boys' love stays out as well, by choice.

/** TMDB's keywords for school-age and under-age characters. */
export const BARRED = [
  170389, 312313, 171341, 190372, 41525, 158752, 160089, 2337, 2087, 229706, 235790, 156777, 190116, 10873,
  10683, 516, 2086, 295738, 41355, 6270, 33910, 41172, 259337, 285902, 173186, 6271, 3551,
  10809, 7665, 254641, 1525, 222303, 160140,
]

/** TMDB's keywords for boys' love and love between men, which Helheim leaves out too. */
export const BL = [289844, 258533, 240305, 265777, 346492, 10180, 171808, 238059, 363345, 381994, 157096]
const BL_WORDS = /\b(?:boy'?s'?[ -]love|yaoi|sh[oō]u?nen[ -]ai|gay (?:romance|love|lovers?|couple|relationship|affair|m[ae]n|sex|erotic\w*|porn\w*|film|movie|drama|series))\b|ボーイズ・?ラブ|보이즈 ?러브/i
const BL_SHORT = /\bBL\b/

const NUMBERS = 'ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|1[0-7]'
const WORDS = new RegExp(`\\b(?:${[
  'loli(?:con|ta)?s?', 'shota(?:con)?', 'under-?\\s?aged?', 'minors', '(?:with|to|of|on) (?:a|the) minor(?!\\s+[a-z])',
  '(?:pre-?)?teen(?:s|age|aged|ager|agers)?', 'tweens?', 'adolescen(?:t|ts|ce)', '(?:pre-?)?pubescen(?:t|ce)', 'puberty', 'jail\\s?bait',
  '(?:elementary|primary|grade|middle|junior high|senior high|high|secondary|boarding|girls\'?|boys\'?)[- ]?school(?:s|er|ers|ing)?', 'pre-?school(?:er|ers)?',
  '(?:junior|senior) high', 'school[- ]?(?:girl|boy|kid|child|mate|uniform)s?', 'schoolchildren', 'classmates?', 'pupils?', 'students?', 'coming[- ]of[- ]age',
  '(?:young|little|small) (?:girl|boy|child)s?', 'child(?:ren)?(?:\'s)?[- ](?:bride|prostitut\\w*|abuse|molest\\w*)s?',
  `(?:${NUMBERS})[- ]years?[- ]olds?`, `(?:aged?|age of) (?:${NUMBERS})`, `(?:turn(?:s|ed|ing)?|only|just) (?:${NUMBERS})(?!\\s+[a-z])`,
].join('|')})\\b`, 'i')
const FOREIGN = /ロリ|ショタ|女子高|女子校|男子高|高校生|中学|小学|未成年|少女|少年|여고|고등학|중학|초등|미성년|소녀|소년/
// Grown-up students
const GROWN = /\b(?:university|college|graduate|grad|medical|law|art|film|doctoral|phd|nursing|acting) students?\b/gi

/** Do these words name someone who may be under age? */
export function tellsOfMinors(...texts) {
  const said = plain(texts)
  return FOREIGN.test(said) || WORDS.test(said.replace(GROWN, ' '))
}

const plain = texts => texts.filter(Boolean).join(' . ').replace(/[‘’]/g, '\'').replace(/[‐‑–]/g, '-')
/** Do these words call it boys' love? */
export const tellsOfBl = (...texts) => { const said = plain(texts); return BL_WORDS.test(said) || BL_SHORT.test(said) }

/** Must this title (a TMDB list item, or its page with its keywords) stay out? */
export function mustStayOut(item) {
  const keywords = item.keywords?.results || item.keywords?.keywords || []
  const words = [item.name, item.title, item.original_name, item.original_title, item.tagline, item.overview, ...keywords.map(k => k.name)]
  return !(item.overview || '').trim() || keywords.some(k => BARRED.includes(k.id) || BL.includes(k.id)) || tellsOfMinors(...words) || tellsOfBl(...words)
}
