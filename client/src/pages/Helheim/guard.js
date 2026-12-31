// What Helheim never shows: anything sexual that may involve someone under
// age. TMDB's keywords and a title's own words are both read, and what can't
// be told (no description at all) stays out. Some harmless titles go with
// them; that is the right way round.

/** TMDB's keywords for school-age and under-age characters. */
export const BARRED = [
  170389, 312313, 171341, 190372, 41525, 158752, 160089, 2337, 2087, 229706, 235790, 156777, 190116, 10873,
  10683, 516, 2086, 295738, 41355, 6270, 33910, 41172, 259337, 285902, 173186, 6271, 3551,
]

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
  const said = texts.filter(Boolean).join(' . ').replace(/[‘’]/g, '\'').replace(/[‐‑–]/g, '-')
  return FOREIGN.test(said) || WORDS.test(said.replace(GROWN, ' '))
}

/** Must this title (a TMDB list item, or its page with its keywords) stay out? */
export function mustStayOut(item) {
  const keywords = item.keywords?.results || item.keywords?.keywords || []
  return !(item.overview || '').trim()
    || keywords.some(k => BARRED.includes(k.id))
    || tellsOfMinors(item.name, item.title, item.original_name, item.original_title, item.tagline, item.overview, ...keywords.map(k => k.name))
}
