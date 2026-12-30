// The titles of the first three: written by hand for people many love
// (titles.json, each from one of their roles), and for anyone else made here
// from the roles you scored highest and what kind of stories those are.
import READY from './titles.json'

const KINDS = [
  [[10749], ['Keeper of the Soft Hours', 'Lantern in the Long Rain', 'Heart That Outlasted Winter', 'Whisper on the Bridge of Light', 'Thief of Quiet Evenings', 'Harbour of Lost Letters']],
  [[14, 10765, 878], ['Walker Between Two Moons', 'Guest of the Hidden Folk', 'Last Spark of the World Tree', 'Dreamer Past the Ninth Gate', 'Rider on the Star Road', 'Voice From the Well of Fate']],
  [[27], ['Candle in the Barrow', 'Whom the Dark Let Go', 'Watcher at the Black Door', 'Song Under the Frozen Lake']],
  [[80, 53], ['Wolf With a Patient Heart', 'Shadow on the Judge’s Stone', 'Knife Behind the Smile', 'Reader of Cold Footprints', 'Oath Sworn in the Dark', 'Raven Over the Guilty']],
  [[9648], ['Finder of Buried Names', 'Riddle the Norns Kept', 'Keyholder of the Silent House', 'Owl Who Knew the Answer']],
  [[10752, 10768, 36], ['Banner in the Last Snow', 'Shield Before the Throne', 'Ink and Iron of the Old Kings', 'Ember of a Fallen House', 'Crownless and Unbowed']],
  [[28, 12, 10759, 37], ['Storm in Human Hands', 'Hammer of the Narrow Pass', 'First Over the Wall', 'Thunder That Learned to Walk', 'Blade the River Returned']],
  [[35, 10751], ['Laughter in the Mead Hall', 'Sunlight on a Crooked Roof', 'Trickster With a Kind Eye', 'Warm Bread and Mischief', 'Merry Guest of Every Hearth']],
  [[10402], ['Harp the Waves Remember', 'Song That Woke the Hall', 'Echo of the Silver String']],
  [[18], ['Bearer of Unspoken Things', 'Still Water, Deep Fire', 'Stone That Kept the Tears', 'Longest Road, Lightest Step', 'Who Stood When the Hall Fell', 'Mender of Broken Vows']],
]

/** Up to three, [[title, role]], for a person whose titles come best loved first. */
export function titlesFor(id, titles = []) {
  if (READY[id]) return READY[id]
  const out = [], used = new Set()
  for (const t of titles) {
    const at = KINDS.findIndex(([genres], i) => !used.has(i) && genres.some(g => t.g.includes(g)))
    if (at < 0) continue
    used.add(at)
    const words = KINDS[at][1]
    out.push([words[(id + t.id) % words.length], t.role || t.t])
    if (out.length === 3) break
  }
  return out
}
