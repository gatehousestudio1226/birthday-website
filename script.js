/*
  What moves on the page. The words stand in words.js, the colours and the movements in style.css,
  the drawings at the end of index.html. Nothing is loaded from anywhere else.
*/
(function () {
  'use strict'

  const find = (selector, inside = document) => inside.querySelector(selector)
  const findAll = (selector, inside = document) => [...inside.querySelectorAll(selector)]
  const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const wait = (ms) => new Promise((done) => { setTimeout(done, isCalm ? 0 : ms) })

  // ------------------------------------------------------------ Reading words.js

  if (typeof words === 'undefined' || /words\.js/.test(window.typo?.file ?? '')) { explainTypo(); return }

  /** What somebody wrote, without blanks around it. */
  const say = (name) => String(words[name] ?? '').trim()
  /** The same as a list: one thing in each line. */
  const linesOf = (name) => say(name).split('\n').map((line) => line.trim()).filter(Boolean)

  /** Something is wrong with the marks in words.js, so nothing of it could be read. Says in plain words where to look. */
  async function explainTypo() {
    const box = Object.assign(document.createElement('p'), { className: 'oops' })
    const tell = (what) => { box.textContent = `Nearly there! ${what} Then this page is back. (If you can't find the mark on your keyboard, copy this one: \` )` }
    tell('Something is wrong in words.js, probably a missing ` mark. Every text needs one before it and one after it.')
    document.body.replaceChildren(box)
    // On the web the file can be read again and searched. After a double click on your own computer it can't.
    const text = await fetch('words.js').then((answer) => answer.text()).catch(() => '')
    let line = 1
    for (const entry of text.split(/^(?=[ \t]*words\.\w+[ \t]*=)/m)) {
      const [, name, first] = /^\s*words\.(\w+)\s*=\s*(\S?)/.exec(entry) ?? []
      const marks = entry.replace(/^\s*\/\/.*$/gm, '').split('`').length - 1
      const wrong = marks === 0 ? 'has to stand between two ` marks, without any other quotation marks.' : marks > 2 ? 'has a ` too many in it. Please take it out.' : marks === 1 ? `has no \` at its ${first === '`' ? 'end' : 'beginning'}. Put one there.` : entry.includes('${') ? 'has a $ with a { behind it. Please take the { out.' : ''
      if (name && wrong) { tell(`In words.js the text of words.${name}, which begins in line ${line}, ${wrong}`); return }
      line += entry.split('\n').length - 1
    }
  }

  /**
   * For whoever makes the page: with "?check" at the end of the address it says what is missing. Whoever gets the page never
   * sees any of this; a photo that isn't there simply stays away.
   */
  const isChecking = /[?&]check\b/.test(location.search)
  let list = null
  function report(text) {
    if (!isChecking) return
    if (!list) { list = Object.assign(document.createElement('ul'), { className: 'check' }); document.body.prepend(list) }
    list.append(Object.assign(document.createElement('li'), { textContent: text }))
  }
  /** Photos that are still being looked into. The last word waits for them. */
  const searches = []

  /**
   * Whether a photo carries the place where it was taken. The notes of a camera begin with "II*" or "MM", wherever they stand in the
   * file (JPG, PNG and WebP keep them in different places), and the place is a list of its own in them. Some programs write it in words.
   */
  function hasPlace(file) {
    const bytes = new DataView(file)
    const listAt = (start, isLittle) => Array.from({ length: bytes.getUint16(start, isLittle) }, (_, index) => { const at = start + 2 + index * 12; return { kind: bytes.getUint16(at, isLittle), value: bytes.getUint32(at + 8, isLittle) } })
    for (let at = 0; at + 8 < bytes.byteLength; at += 1) {
      const isLittle = bytes.getUint32(at) === 0x49492A00
      if (!isLittle && bytes.getUint32(at) !== 0x4D4D002A) continue
      try {
        const place = listAt(at + bytes.getUint32(at + 4, isLittle), isLittle).find(({ kind }) => kind === 0x8825)
        if (place && listAt(at + place.value, isLittle).some(({ kind }) => kind === 2)) return true
      } catch { /* It only looked like such notes. */ }
    }
    return new TextDecoder('latin1').decode(file).includes('GPSLatitude')
  }

  /** The address of a file in the folder "photos". A "#" or a "?" in its name would end the address too early. */
  const inPhotos = (file) => `photos/${file.replace(/[#?]/g, (sign) => encodeURIComponent(sign))}`

  // ------------------------------------------------------------ The drawings

  /** Puts a drawing from the end of index.html into its place. */
  const place = (name, box) => { box.append(find(`#draw-${name}`).content.cloneNode(true)); return box }
  const SVG = 'http://www.w3.org/2000/svg'
  function draw(tag, attributes = {}, parent = null) {
    const shape = document.createElementNS(SVG, tag)
    for (const [name, value] of Object.entries(attributes)) shape.setAttribute(name, value)
    if (parent) parent.append(shape)
    return shape
  }
  const HEART = 'M0,18C-30,-2 -16,-23 0,-8.4C16,-23 30,-2 0,18Z'

  /** Writes a few words on a drawing, on one line or two, as large as the room allows. */
  function writeOn(picture, text, { x, y, width, height, size, turn = 0 }) {
    const parts = text.split(/\s+/)
    const halves = parts.map((_, index) => [parts.slice(0, index).join(' '), parts.slice(index).join(' ')]).filter(([first]) => first)
    const longest = (lines) => Math.max(...lines.map((line) => line.length))
    const best = halves.sort((a, b) => longest(a) - longest(b) || b[0].length - a[0].length)[0]
    let written = null
    for (const lines of [[text], best].filter(Boolean)) {
      const group = draw('g', { transform: `rotate(${turn} ${x} ${y})` }, picture)
      const rows = lines.map((line) => { const row = draw('text', { 'font-size': 100 }, group); row.textContent = line; return row })
      const widest = Math.max(...rows.map((row) => row.getComputedTextLength()), 1)
      const own = Math.min(size, (width / widest) * 100, height / (rows.length * 0.86))
      if (written && own < written.own * 1.05) { group.remove(); continue }
      written?.group.remove()
      rows.forEach((row, index) => { row.setAttribute('x', x); row.setAttribute('y', y + own * 0.3 + (index - (rows.length - 1) / 2) * own * 0.86); row.setAttribute('font-size', own) })
      written = { group, own }
    }
  }

  // ------------------------------------------------------------ The name on its flags

  /** Arabic letters hold hands: there a whole word hangs on one wide flag. And some languages are read from the right. */
  const HOLDS_HANDS = /[\p{Script=Arabic}\p{Script=Syriac}\p{Script=Nko}\p{Script=Mongolian}]/u
  const FROM_RIGHT = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u
  /** Letters as eyes count them: an accent, a Tamil vowel or the parts of an emoji stay with what they belong to. */
  const lettersOf = (word) => (window.Intl?.Segmenter ? [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(word)].map((one) => one.segment) : word.match(/\P{M}\p{M}*/gu) ?? [])
  const widthOf = (letter) => (letter === ' ' ? 0.55 : HOLDS_HANDS.test(letter) ? 0.6 + lettersOf(letter).length * 0.36 : 1)

  /** Shares a name out between the strings, about `most` flags on each. Between two words hangs a heart. */
  function stringsFor(name, most) {
    const cut = (word) => {
      if (HOLDS_HANDS.test(word)) return [[word]]
      const letters = lettersOf(word.toLocaleUpperCase())
      // One long word would rather have small flags than two strings.
      const rows = Math.ceil(letters.length / (most + 4))
      return Array.from({ length: rows }, (_, row) => letters.slice(Math.ceil((row * letters.length) / rows), Math.ceil(((row + 1) * letters.length) / rows)))
    }
    const strings = [[]]
    for (const piece of name.split(/[\s\-–]+/).filter(Boolean).flatMap(cut)) {
      const last = strings[strings.length - 1]
      if (!last.length) last.push(...piece)
      else if (last.length + 1 + piece.length <= most) last.push(' ', ...piece)
      else strings.push(piece)
    }
    return strings.map((letters) => (FROM_RIGHT.test(name) ? letters.reverse() : letters))
  }

  /** The papers in an order in which no two neighbours look alike. */
  const PAPERS = [
    { paper: 'main', print: 'dots-main', ink: 'paper', rim: 'main-dark' }, { paper: 'paper', print: 'checks', ink: 'main-deep', rim: '' }, { paper: 'second', print: 'stripes', ink: 'main-deep', rim: '' },
    { paper: 'third', print: '', ink: 'main-dark', rim: '' }, { paper: 'paper', print: 'dots-second', ink: 'pen', rim: '' }, { paper: 'kraft', print: '', ink: 'main-deep', rim: '' },
  ]
  /** The prints on the flags. */
  function printPapers() {
    const box = draw('svg', { 'width': 0, 'height': 0, 'aria-hidden': 'true', 'style': 'position:absolute' })
    const print = (id, size, shapes) => { const pattern = draw('pattern', { id, width: size, height: size, patternUnits: 'userSpaceOnUse' }, box); for (const [tag, attributes] of shapes) draw(tag, attributes, pattern) }
    const dots = (colour) => [['circle', { cx: 6, cy: 6, r: 3, fill: `var(--${colour})` }], ['circle', { cx: 18, cy: 18, r: 3, fill: `var(--${colour})` }]]
    print('checks', 24, [['path', { d: 'M0,0H12V24H0Z', fill: 'var(--main)', opacity: 0.3 }], ['path', { d: 'M0,0H24V12H0Z', fill: 'var(--main)', opacity: 0.3 }]])
    print('dots-main', 24, dots('main-light'))
    print('dots-second', 24, dots('second'))
    print('stripes', 26, [['path', { d: 'M0,26L26,0H13L0,13ZM26,26V13L13,26Z', fill: 'var(--paper)', opacity: 0.75 }]])
    document.body.append(box)
  }

  /** One flag, 100 units wide for one letter. */
  function flagFor(letter, index, share) {
    const half = 50 * share
    const picture = draw('svg', { viewBox: `${-half - 6} -8 ${half * 2 + 12} 150` })
    if (letter === ' ') { draw('path', { d: HEART, fill: 'var(--main)', stroke: 'var(--paper)', 'stroke-width': 3, transform: 'translate(0 26) scale(1.15)' }, picture); return picture }
    const { paper, print, ink, rim } = PAPERS[index % PAPERS.length]
    const shape = `M${-half},-5H${half}V92L0,131L${-half},92Z`
    for (const thick of [9, 4]) draw('path', { d: shape, fill: '#2B1510', stroke: '#2B1510', 'stroke-width': thick, 'stroke-linejoin': 'round', opacity: 0.09, transform: 'translate(2 5)' }, picture)
    draw('path', { d: shape, fill: `var(--${paper})` }, picture)
    if (print) draw('path', { d: shape, fill: `url(#${print})` }, picture)
    else draw('path', { d: `M${-half + 7},12V88L0,122L${half - 7},88V12`, fill: 'none', stroke: '#FFFFFF', 'stroke-width': 2, 'stroke-dasharray': '6 5', opacity: 0.6 }, picture)
    draw('path', { d: `M${-half},-5H${half}V7H${-half}Z`, fill: '#2B1510', opacity: 0.15 }, picture)
    if (letter) {
      const text = draw('text', { x: 0, y: 70, fill: `var(--${ink})`, stroke: rim ? `var(--${rim})` : '#FFFDF8' }, picture)
      if (!print) text.setAttribute('stroke', 'none')
      text.textContent = letter
    }
    return picture
  }

  function hangFlags(box, name) {
    box.replaceChildren()
    const wide = box.clientWidth
    const most = wide < 560 ? 9 : 14
    const strings = stringsFor(name, most)
    const tallest = strings.length > 2 ? 46 : strings.length > 1 ? 58 : 74
    let top = 10
    let index = 0
    for (const letters of strings) {
      const shares = letters.map(widthOf)
      const total = shares.reduce((sum, share) => sum + share, 0)
      const one = Math.min(wide < 560 ? tallest : tallest * 1.45, innerHeight * 0.14, (wide - 26) / (total * 1.1))
      const sag = Math.min(34, wide * 0.05) * (strings.length > 1 ? 0.7 : 1)
      const heightAt = (x) => top + 4 * sag * (x / wide) * (1 - x / wide)
      const turnAt = (x) => (Math.atan((4 * sag * (1 - (2 * x) / wide)) / wide) * 180) / Math.PI
      const string = draw('svg', { class: 'string', viewBox: `0 0 ${wide} 100`, preserveAspectRatio: 'none', style: 'height:100px' })
      draw('path', { d: `M0,${top}Q${wide / 2},${top + sag * 2} ${wide},${top}`, pathLength: 1 }, string)
      box.append(string)
      const hang = (letter, x, across, share) => {
        const flag = document.createElement('span')
        flag.className = 'flag'
        flag.style.cssText = `left:${x}px;top:${heightAt(x) - across * 0.08}px;width:${across * share * 1.12}px;height:${across * 1.5}px;--turn:${(turnAt(x) * 0.9).toFixed(1)}deg;--n:${index % 40}`
        const inner = document.createElement('i')
        inner.append(flagFor(letter, index, share))
        flag.append(inner)
        box.append(flag)
        const text = find('text', flag)
        if (text) {
          const room = text.getBBox()
          const fits = Math.min(1.12, (76 * share) / Math.max(room.width, 1), 74 / Math.max(room.height * 0.72, 1))
          text.setAttribute('transform', `translate(0 ${46 * (1 - fits)}) scale(${fits.toFixed(3)})`)
        }
        index += 1
      }
      let x = wide / 2 - (total * one * 1.1) / 2
      const free = x
      // Small ones beside a short name, so that no string is bare.
      const little = Math.min(one * 0.56, 46)
      const count = Math.floor((free - 6) / (little * 1.25))
      for (let n = 0; n < count; n += 1) hang('', (free * (n + 0.5)) / count, little, 1)
      letters.forEach((letter, at) => { const across = shares[at] * one * 1.1; hang(letter, x + across / 2, one, shares[at]); x += across })
      for (let n = 0; n < count; n += 1) hang('', wide - free + (free * (n + 0.5)) / count, little, 1)
      top += one * 1.38
    }
    box.style.height = `${top + 26}px`
  }

  // ------------------------------------------------------------ The candles

  /** From the wick upwards. The middle one had a wish in it. */
  const SMOKE = 'M16,34C9,22 24,12 15,-2C8,-14 24,-24 16,-38C11,-48 21,-56 17,-68'
  const WISH = 'M16,34C9,18 23,4 16,-14C-2,-25 -24,-42 -23,-60C-22,-79 7,-83 16,-60C25,-83 54,-79 55,-60C56,-42 34,-25 16,-14'
  function smokeOver(flame, isWish) {
    const smoke = draw('svg', { class: `smoke${isWish ? ' is-wish' : ''}`, viewBox: '0 0 32 40' })
    smoke.style.cssText = flame.style.cssText
    // Twice, wide and faint and then narrow: a line alone would be a wire.
    for (let layer = 0; layer < 2; layer += 1) draw('path', { d: isWish ? WISH : SMOKE, pathLength: 1 }, smoke)
    return smoke
  }

  function throwConfetti(party) {
    const box = Object.assign(document.createElement('span'), { className: 'confetti' })
    const colours = ['main', 'second', 'third', 'main-light', 'leaf', 'second-light']
    for (let n = 0; n < 34; n += 1) {
      const bit = document.createElement('i')
      const roll = Math.random
      bit.style.cssText = `left:${roll() * 100}%;background:var(--${colours[n % colours.length]});--long:${(2.6 + roll() * 2.2).toFixed(2)}s;--wait:${(roll() * 1.1).toFixed(2)}s;--drift:${Math.round((roll() - 0.5) * 160)}px;--spin:${Math.round((roll() - 0.5) * 1400)}deg`
      box.append(bit)
    }
    party.append(box)
    setTimeout(() => box.remove(), 6500)
  }

  function setUpParty() {
    const party = find('.party')
    const cake = find('.cake')
    const hint = find('.hint', party)
    find('.title').textContent = say('title')
    find('.title').classList.toggle('is-long', say('title').length > 18)
    // For ears: the whole name instead of one letter on each flag.
    find('h1', party).setAttribute('aria-label', `${say('title')} ${say('name')}`)
    place('balloons', find('.balloons')).querySelectorAll('.balloon').forEach((balloon, index) => balloon.style.setProperty('--n', index))
    place('cake', find('.stand'))
    const flames = findAll('.flame', place('candles', find('.candles')))
    flames.forEach((flame, index) => flame.style.setProperty('--n', index))
    const flag = find('.words', cake)
    if (say('flag')) writeOn(flag, say('flag'), { x: 430, y: 95, width: 164, height: 78, size: 68, turn: 1.5 })
    else draw('path', { d: HEART, fill: '#FFFDF6', transform: 'translate(432 96) scale(1.5)' }, flag)
    cake.setAttribute('aria-label', `${say('makeAWish')}.`)

    let isLit = false
    let isBusy = true
    const tell = (text, isDown = false) => { hint.textContent = text; find('.told').textContent = text; hint.classList.toggle('is-down', isDown) }
    // Whoever taps on the words means what they say.
    hint.addEventListener('click', () => { if (hint.classList.contains('is-down')) find('section:not([hidden])')?.scrollIntoView({ block: 'start' }); else cake.click() })
    /** The candles catch: after the whole show at first, and later at once. */
    async function light(isFirst) {
      isBusy = true
      party.style.setProperty('--dusk', isFirst ? '2.7s' : '0s')
      cake.style.setProperty('--catch', isFirst ? '3.4s' : '.5s')
      findAll('.smoke', cake).forEach((old) => old.remove())
      cake.classList.remove('is-out')
      cake.classList.add('is-lit')
      party.classList.remove('is-day')
      party.classList.add('is-evening')
      await wait(isFirst ? 5000 : 1600)
      isLit = true
      isBusy = false
      if (!isFirst) tell(say('makeAWish'))
    }
    /** One after the other, away from the finger. */
    async function blow(x) {
      isBusy = true
      isLit = false
      const box = cake.getBoundingClientRect()
      const isFromRight = x > box.left + box.width * 0.39
      cake.style.setProperty('--wind', isFromRight ? -1 : 1)
      flames.forEach((flame, index) => flame.style.setProperty('--m', isFromRight ? flames.length - 1 - index : index))
      cake.classList.replace('is-lit', 'is-out')
      find('.candles').append(...flames.map((flame, index) => smokeOver(flame, index === 2)))
      tell('')
      await wait(2300)
      party.classList.replace('is-evening', 'is-day')
      if (!isCalm) throwConfetti(party)
      tell(find('section:not([hidden])') ? say('thereIsMore') : '', true)
      await wait(1400)
      isBusy = false
    }
    cake.addEventListener('click', (event) => { if (!isBusy) { if (isLit) blow(event.clientX || -1); else light(false) } })

    /** The cake gets the room that the flags and the words leave, and the evening is brightest at its candles. */
    function layTable() {
      hangFlags(find('.flags'), say('name'))
      const room = party.clientHeight - find('h1', party).offsetHeight - Number.parseFloat(getComputedStyle(party).paddingBottom)
      party.style.setProperty('--cake', `${Math.max(150, Math.min(party.clientWidth * 0.86, 460, (room - 8) / 0.93)).toFixed(0)}px`)
      party.style.setProperty('--x', `${(cake.offsetLeft + cake.offsetWidth * 0.39).toFixed(0)}px`)
      party.style.setProperty('--y', `${(cake.offsetTop + cake.offsetHeight * 0.27).toFixed(0)}px`)
    }
    layTable()
    party.classList.remove('is-waiting')
    light(true)
    wait(6100).then(() => { if (isLit) tell(say('makeAWish')) })
    // Turning the phone hangs the flags anew.
    let last = innerWidth
    addEventListener('resize', () => { if (innerWidth !== last) { last = innerWidth; layTable() } })
  }

  // ------------------------------------------------------------ The jar

  function setUpJar() {
    const reasons = linesOf('reasons')
    const scene = find('.reasons')
    if (!reasons.length) { scene.remove(); return }
    const [note, jar, hint] = [find('.note', scene), find('.jar', scene), find('.hint', scene)]
    const [text, count] = [find('p', note), find('small', note)]
    place('jar', jar)
    writeOn(find('.words', jar), reasons.length > 1 ? `${reasons.length} ${say('onTheJar')}`.trim() : say('onTheJar'), { x: 170, y: 283, width: 246, height: 88, size: 72, turn: -3 })
    // The hearts lie in it from the bottom to the top.
    const hearts = findAll('.one', jar)
    /** Before the first tap the note says what to do. */
    function begin() {
      hearts.forEach((heart) => heart.classList.remove('is-out'))
      text.textContent = say('tapTheJar')
      count.textContent = ''
      hint.textContent = ''
      note.classList.add('is-first')
    }
    begin()
    jar.setAttribute('aria-label', say('tapTheJar'))
    let taken = 0

    async function fly() {
      if (isCalm) return
      const [from, to, home] = [jar, note, scene].map((one) => one.getBoundingClientRect())
      const heart = draw('svg', { class: 'fly', viewBox: '-26 -26 52 52' }, scene)
      draw('path', { d: HEART, stroke: '#FFFEFA', 'stroke-width': 4, 'stroke-linejoin': 'round' }, heart)
      Object.assign(heart.style, { left: `${from.left + from.width / 2 - home.left - 27}px`, top: `${from.top + from.height * 0.12 - home.top - 27}px` })
      const up = to.top + to.height / 2 - from.top - from.height * 0.12
      await heart.animate([
        { transform: 'scale(.3)', opacity: 0 }, { transform: `translate(-34px, ${up * 0.45}px) rotate(-16deg) scale(1)`, opacity: 1, offset: 0.45 }, { transform: `translate(0, ${up}px) scale(2.6)`, opacity: 0 },
      ], { duration: 620, easing: 'cubic-bezier(.3, .6, .4, 1)' }).finished
      heart.remove()
    }
    let isBusy = false
    jar.addEventListener('click', async () => {
      if (isBusy) return
      isBusy = true
      jar.classList.remove('is-shaken')
      void jar.offsetWidth
      jar.classList.add('is-shaken')
      if (taken > reasons.length) {
        taken = 0
        begin()
        isBusy = false
        return
      }
      const isLast = taken === reasons.length
      if (!isLast) await fly()
      taken += 1
      const left = Math.max(0, Math.round(hearts.length * (1 - taken / reasons.length)))
      hearts.forEach((heart, index) => heart.classList.toggle('is-out', index >= left))
      text.textContent = isLast ? say('thatWasAll') : reasons[taken - 1]
      text.dir = 'auto'
      count.textContent = isLast || reasons.length === 1 ? '' : `${taken} / ${reasons.length}`
      hint.textContent = isLast ? say('putThemBack') : ''
      note.classList.remove('is-first', 'is-new')
      note.classList.toggle('is-even', taken % 2 === 0)
      void note.offsetWidth
      note.classList.add('is-new')
      isBusy = false
    })
  }

  // ------------------------------------------------------------ The photos

  function setUpPhotos() {
    const scene = find('.photos')
    const photos = linesOf('photos').map((line) => { const [file, ...under] = line.split('|'); return { file: file.trim(), under: under.join('|').trim() } })
    const turns = [-3.5, 2.8, -1.8, 3.4]
    // On a phone one photo hangs on each string, on a wide screen as many as fit.
    const perString = Math.max(1, Math.min(3, Math.floor(innerWidth / 330)))
    for (let first = 0; first < photos.length; first += perString) {
      const line = Object.assign(document.createElement('div'), { className: 'line' })
      const string = draw('svg', { viewBox: '0 0 100 48', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, line)
      draw('path', { d: 'M0,3Q50,45 100,3', 'vector-effect': 'non-scaling-stroke' }, string)
      photos.slice(first, first + perString).forEach(({ file, under }, index, all) => {
        const photo = Object.assign(document.createElement('figure'), { className: 'photo' })
        // It hangs where the string is at this place.
        const at = (index + 0.5) / all.length
        photo.style.cssText = `--turn:${turns[(first + index) % turns.length]}deg;--hang:${(4 * 21 * at * (1 - at) + 3).toFixed(0)}px`
        const picture = Object.assign(document.createElement('img'), { src: inPhotos(file), alt: under ? '' : 'A photo', decoding: 'async' })
        picture.addEventListener('error', () => {
          report(/\.hei[cf]$/i.test(file) ? `"${file}": most browsers can't show photos of this kind. Save it as JPG and upload that.` : `"${file}" is not in the folder "photos", or its name is written differently there. Capital letters and the ending have to be the same.`)
          photo.remove()
          if (!find('.photo', line)) line.remove()
          if (!find('.photo', scene)) scene.hidden = true
        })
        if (isChecking) searches.push(fetch(picture.src).then((answer) => (answer.ok ? answer.arrayBuffer() : new ArrayBuffer(0))).then((photo) => { if (hasPlace(photo)) report(`"${file}" carries the place where it was taken, and everybody can read it. GitHub keeps old files, so the sure way is: delete this repository, make a new copy, and upload a screenshot of the photo instead.`) }).catch(() => {}))
        const words = Object.assign(document.createElement('figcaption'), { textContent: under, dir: 'auto' })
        photo.append(picture, words)
        line.append(photo)
      })
      scene.append(line)
    }
    scene.hidden = !photos.length
  }

  // ------------------------------------------------------------ The letter

  function setUpLetter() {
    const scene = find('.post')
    const [holder, letter, envelope, hint, end] = [find('.holder'), find('.letter'), find('.envelope'), find('.hint', scene), find('.end')]
    if (!say('letter')) { scene.remove(); return }
    place('envelope', envelope)
    writeOn(find('.words', envelope), `${say('onTheEnvelope')} ${say('name')}`.trim(), { x: 240, y: 262, width: 330, height: 74, size: 62, turn: -3 })
    for (const part of say('letter').split(/\n\s*\n/)) letter.append(Object.assign(document.createElement('p'), { textContent: part.trim(), dir: 'auto' }))
    if (say('from')) letter.append(Object.assign(document.createElement('p'), { className: 'signed', textContent: say('from'), dir: 'auto' }))
    hint.textContent = say('tapTheEnvelope')
    envelope.setAttribute('aria-label', say('tapTheEnvelope'))
    find('a', end).textContent = say('onceMore')
    // From the start: the page as if it were opened for the first time.
    find('a', end).addEventListener('click', (event) => { event.preventDefault(); scrollTo(0, 0); location.reload() })

    envelope.addEventListener('click', async () => {
      if (scene.classList.contains('is-open')) return
      hint.textContent = ''
      scene.classList.add('is-opening')
      await wait(850)
      holder.hidden = false
      scene.classList.replace('is-opening', 'is-open')
      envelope.disabled = true
      scrollTo({ top: holder.getBoundingClientRect().top + scrollY - 14 })
      // The envelope slides down and leaves the letter behind.
      if (!isCalm) {
        const inside = -Number.parseFloat(getComputedStyle(holder).marginBottom)
        await holder.animate([{ height: `${inside}px` }, { height: `${holder.offsetHeight}px` }], { duration: Math.min(3200, 1300 + holder.offsetHeight), easing: 'cubic-bezier(.45, 0, .3, 1)' }).finished
      }
      letter.focus({ preventScroll: true })
      end.hidden = false
    })
  }

  // ------------------------------------------------------------ The song

  function setUpSong() {
    if (!say('song')) return
    const button = find('.song')
    const song = new Audio(inPhotos(say('song')))
    song.loop = true
    song.preload = 'none'
    const show = () => { button.textContent = song.paused ? '♪' : '❚❚'; button.setAttribute('aria-label', song.paused ? 'Play the song' : 'Stop the song') }
    if (isChecking) { song.preload = 'metadata'; song.addEventListener('error', () => report(`The song "${say('song')}" is not in the folder "photos", or its name is written differently there.`)) }
    song.addEventListener('play', show)
    song.addEventListener('pause', show)
    button.addEventListener('click', () => { if (song.paused) song.play().catch(() => { button.hidden = true }); else song.pause() })
    show()
    button.hidden = false
  }

  // ------------------------------------------------------------ And now everything

  const looks = { cherry: 'cherry', midnight: 'midnight' }
  document.documentElement.dataset.look = looks[say('colours').toLowerCase()] ?? 'sprinkles'
  document.title = `${say('title')} ${say('name')}`.trim()
  if (say('language')) document.documentElement.lang = say('language')
  find('.party').classList.add('is-waiting')
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual'

  // The letters have to be there before the flags are cut. But nobody waits for them longer than a second.
  const fonts = document.fonts ? Promise.all([document.fonts.load('800 60px Flags', say('name')), document.fonts.load('700 60px Hand', 'a')]).catch(() => {}) : Promise.resolve()
  const isSeen = new Promise((done) => { if (!document.hidden) done(); else document.addEventListener('visibilitychange', () => { if (!document.hidden) done() }) })
  Promise.all([Promise.race([fonts, new Promise((done) => { setTimeout(done, 1000) })]), isSeen]).then(() => {
    printPapers()
    setUpParty()
    setUpJar()
    setUpPhotos()
    setUpLetter()
    setUpSong()
    for (const name of ['name', 'from', 'letter', 'reasons']) if (!say(name)) report(`words.${name} is empty.`)
    if (say('letter').includes('Dear Maya') && say('name') !== 'Maya') report('The letter still says "Dear Maya".')
    if (isChecking) {
      for (const name of ['name', 'from', 'flag', 'reasons', 'letter']) {
        const [found] = /[\w.+-]{1,64}@[\w-]+\.\w+|[+(]*(?:\d[ ()-]{0,2}){9,}/.exec(say(name)) ?? []
        if (found) report(`words.${name}: "${found.trim()}" looks like a phone number or an e-mail address, and everybody can read it.`)
      }
      Promise.all([...searches, new Promise((done) => { setTimeout(done, 4000) })]).then(() => report(list ? 'Everything else is there.' : 'Everything is there. Take "?check" off the address and send it.'))
    }
    // What lies further down moves only when somebody gets there.
    const watcher = new IntersectionObserver((all) => { for (const { target, isIntersecting } of all) if (isIntersecting) { target.classList.remove('is-below'); watcher.unobserve(target) } }, { rootMargin: '0px 0px -22% 0px' })
    for (const scene of findAll('section')) if (!scene.hidden) { scene.classList.add('is-below'); watcher.observe(scene) }
  })
})()
