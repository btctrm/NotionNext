import { useCallback, useEffect, useRef, useState } from 'react'
import { createTide, phaseName } from './tideSky'
import { cfg, groupRoutes } from '../lib'
import styles from './tide.module.css'

// Cover lines only. URLs, category, dates and the complete titles come from Notion.
const covers = new Map([
  ['夜视仪—如何看清一个人的真实攀爬能力', '夜视仪'],
  ['磕线即嗑💊？论攀岩为什么一定得磕线？', '为什么一定得磕线？'],
  ['新人攀岩指南—入门阶段', '新人攀岩指南'],
  ['交大攀岩-一个非传统型攀岩队', '一支非传统的攀岩队'],
  ['一件衫，一种信仰：献给那些不被看见的坚持', '一件衫，一种信仰'],
  ['招新完毕入队通知', '入队以后'],
  ['为什么建立专门的攀岩队文档-攀岩wiki', '攀岩队为什么需要 Wiki？'],
  ['24上海赛后小小报告（观察员版）', '上海赛后小报告'],
  ['24年上海赛前tips', '上海赛前笔记'],
  ['10月上海赛前训练计划-大方向', '十月备赛'],
  ['攀岩队挑新人小指南1.0', '挑新人小指南'],
  ['Reintroduce 野协攀岩队', '重新认识野协攀岩队'],
  ['攀岩队选人参考标准&攀岩高手公式', '攀岩高手公式'],
  ['攀岩教学有感——增加对英伟达信仰', '从攀岩教学想到英伟达'],
  ['攀岩赛道小分析/被严重低估的攀岩', '被低估的攀岩'],
  ['Why Bitcoin Is valuable', 'Why Bitcoin Is Valuable']
])
const pad = n => String(n).padStart(2, '0')
const mod = (n, total) => ((n % total) + total) % total

function headline(title) {
  const words = covers.get(title) || title
  if (words === '为什么一定得磕线？')
    return (
      <>
        为什么一定
        <br />
        得磕线？
      </>
    )
  if (words === 'Why Bitcoin Is Valuable')
    return (
      <>
        Why Bitcoin
        <br />
        Is Valuable
      </>
    )
  return words
}
function dateOf(p) {
  const stamp = p.publishDate || p.date?.start_date || p.publishDay
  if (!stamp) return ''
  const date = new Date(stamp)
  return Number.isNaN(date.valueOf())
    ? ''
    : date.toISOString().slice(0, 10).replaceAll('-', '.')
}
function localPath(value) {
  return (
    typeof value === 'string' && /^\/(?![\/\\])[^\u0000-\u001f\\]+$/.test(value)
  )
}

export default function TideHome({ allNavPages, NOTION_CONFIG }) {
  const routes = groupRoutes(allNavPages, NOTION_CONFIG)
  const about = cfg('TRAVERSE_ABOUT_SLUG', NOTION_CONFIG)
  const extra = cfg('TRAVERSE_EXTRA_LINKS', NOTION_CONFIG)
  const items = routes
    .flatMap(r => r.posts)
    .filter(p => p.title?.trim() && localPath(p.href))
  const target = '/' + String(about || 'about').replace(/^\/+/, '')
  const links = Array.isArray(extra)
    ? extra.filter(a => /^https:\/\//i.test(a?.href))
    : []
  if (!items.length)
    return <a href={localPath(target) ? target : '/about'}>关于 ↗</a>
  return (
    <Scene
      key={items.length}
      items={items}
      routes={routes}
      about={localPath(target) ? target : '/about'}
      extra={links}
    />
  )
}

function Scene({ items, routes, about, extra }) {
  const total = items.length,
    first = Math.min(1, total - 1)
  const [position, setPosition] = useState(first)
  const [playing, setPlaying] = useState(false)
  const [query, setQuery] = useState('')
  const [tip, setTip] = useState(-1)
  const index = mod(position, total)
  // Keep one continuous day across any number of posts, including the last-to-first transition.
  const phase = 1 + ((position - first) * 16) / total
  const [hour, period] = phaseName(phase)
  const post = items[index],
    name = covers.get(post.title) || post.title
  const latin = /^[a-z]/i.test(name),
    long = name.length > 6 && name !== '为什么一定得磕线？'
  const canvas = useRef(null),
    grain = useRef(null),
    sea = useRef(null),
    dialog = useRef(null)
  const scene = useRef(null),
    gesture = useRef(null),
    ignoreClick = useRef(0),
    speed = useRef(0)
  const step = useCallback(delta => {
    speed.current = 1120
    setPlaying(false)
    setTip(-1)
    setPosition(x => x + delta)
  }, [])
  const select = i => {
    speed.current = 300
    setPlaying(false)
    setPosition(p => p - mod(p, total) + i)
  }
  useEffect(() => {
    let handle
    try {
      handle = createTide(canvas.current, grain.current, 1)
      sea.current = handle
    } catch {
      canvas.current.style.opacity = '0'
    }
    return () => {
      handle?.dispose()
      sea.current = null
    }
  }, [])
  useEffect(() => {
    sea.current?.change(phase, playing ? 1770 : speed.current, playing)
  }, [phase, playing])
  useEffect(() => {
    if (!playing) return
    let remaining = total
    let timer
    function advance() {
      if (remaining-- <= 0) {
        setPlaying(false)
        return
      }
      setPosition(x => x + 1)
      timer = setTimeout(advance, 1780)
    }
    timer = setTimeout(advance, 220)
    return () => clearTimeout(timer)
  }, [playing, total])
  useEffect(() => {
    const root = scene.current
    let at = -1000,
      quiet = -1000,
      amount = 0
    function scroll(e) {
      if (e.ctrlKey || e.metaKey || dialog.current.open) return
      const y = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      if (!y) return
      e.preventDefault()
      const now = performance.now(),
        idle = now - quiet > 135
      if (idle || amount * y < 0) amount = 0
      quiet = now
      if (now - at < 370 || (!idle && now - at < 840)) return
      amount += y * (e.deltaMode ? 34 : 1)
      if (Math.abs(amount) > 24) {
        step(Math.sign(amount))
        amount = 0
        at = now
      }
    }
    function keys(e) {
      if (
        e.defaultPrevented ||
        dialog.current.open ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.repeat ||
        e.target.closest?.('input,textarea,select,[contenteditable]')
      )
        return
      if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) {
        e.preventDefault()
        step(e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1)
      }
      if (e.code === 'Space' && e.target === document.body) {
        e.preventDefault()
        setPlaying(v => !v)
      }
    }
    const hide = () => {
      if (document.hidden) setPlaying(false)
    }
    const stop = () => setPlaying(false)
    root.addEventListener('wheel', scroll, { passive: false })
    window.addEventListener('keydown', keys)
    window.addEventListener('pagehide', stop)
    document.addEventListener('visibilitychange', hide)
    return () => {
      root.removeEventListener('wheel', scroll)
      window.removeEventListener('keydown', keys)
      window.removeEventListener('pagehide', stop)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [step])
  function open() {
    setPlaying(false)
    setQuery('')
    setTip(-1)
    dialog.current.showModal()
    dialog.current.scrollTop = 0
    sea.current?.suspend(true)
  }
  function down(e) {
    if (
      e.isPrimary === false ||
      e.button !== 0 ||
      e.target.closest('header,footer,button,dialog')
    ) {
      gesture.current = null
      return
    }
    gesture.current = [e.clientX, e.clientY, e.pointerId]
  }
  function up(e) {
    const a = gesture.current
    gesture.current = null
    if (!a || a[2] !== e.pointerId) return
    const dx = a[0] - e.clientX,
      dy = a[1] - e.clientY,
      d = Math.abs(dx) > Math.abs(dy) ? dx : dy
    if (Math.abs(d) > 34) {
      ignoreClick.current = performance.now() + 320
      step(Math.sign(d))
    }
  }
  const term = query.trim().toLowerCase()
  const found = items.filter(p =>
    (p.title + ' ' + (p.category || '')).toLowerCase().includes(term)
  )
  return (
    <main
      ref={scene}
      className={styles.scene}
      data-trm-tide='day'
      data-auto={playing || undefined}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={() => {
        gesture.current = null
      }}
      onPointerMove={e => sea.current?.point(e)}
      onClickCapture={e => {
        if (
          performance.now() < ignoreClick.current &&
          e.target.closest('article a')
        )
          e.preventDefault()
      }}
    >
      <canvas ref={canvas} aria-hidden='true' />
      <div data-t='air' />
      <div data-t='noise' ref={grain} />
      <header>
        <button data-t='word' onClick={() => select(first)}>
          Truman <i>Yang</i>
        </button>
        <button data-t='list' onClick={open} aria-haspopup='dialog'>
          <svg viewBox='0 0 31 18' aria-hidden='true'>
            <path d='M0 4Q5 0 10 4T20 4T30 4M0 10Q5 6 10 10T20 10T30 10M0 16Q5 12 10 16T20 16T30 16' />
          </svg>
          篇目
        </button>
        <a href={about}>关于 ↗</a>
      </header>
      <article aria-live={playing ? 'off' : 'polite'} key={post.href}>
        <div data-t='meta'>
          {post.category || '未分类'}
          <i />
          <time>{dateOf(post)}</time>
        </div>
        <h1 data-long={long || undefined} data-latin={latin || undefined}>
          <a aria-label={post.title} title={post.title} href={post.href}>
            {headline(post.title)}
          </a>
        </h1>
        <a data-t='read' href={post.href}>
          阅读全文
          <svg viewBox='0 0 52 20' aria-hidden='true'>
            <path d='M0 10H50L40 3M50 10L40 17' />
          </svg>
        </a>
      </article>
      <div data-t='daybar'>
        <span data-t='stamp' title='模拟天色'>
          <i>{hour}</i>
          {period}
        </span>
        <button
          data-t='play'
          aria-pressed={playing}
          onClick={() => setPlaying(!playing)}
        >
          <svg viewBox='0 0 14 14' aria-hidden='true'>
            <path
              d={playing ? 'M2 1H5V13H2ZM9 1H12V13H9Z' : 'M2 1L12 7L2 13Z'}
            />
          </svg>
          <span>{playing ? '停止连播' : '连播昼夜'}</span>
        </button>
      </div>
      <footer>
        <div data-t='count'>
          {pad(index + 1)} <small>/ {pad(total)}</small>
        </div>
        <nav
          data-t='marks'
          aria-label='拖动选文'
          style={{
            '--at': ((index + 0.5) * 100) / total + '%',
            '--spacing': 100 / Math.min(total, 72) + '%'
          }}
          onPointerLeave={() => setTip(-1)}
        >
          <i />
          <input
            type='range'
            aria-label='切换文章'
            min={0}
            max={Math.max(1, total - 1)}
            value={index}
            disabled={total === 1}
            aria-valuetext={post.title}
            onChange={e => select(Number(e.currentTarget.value))}
            onPointerMove={e => {
              if (e.pointerType === 'mouse') {
                const r = e.currentTarget.getBoundingClientRect()
                setTip(
                  Math.min(
                    total - 1,
                    Math.max(
                      0,
                      Math.floor((total * (e.clientX - r.left)) / r.width)
                    )
                  )
                )
              }
            }}
          />
          {tip >= 0 && (
            <span
              data-t='tip'
              style={{
                left:
                  Math.min(85, Math.max(15, (100 * (tip + 0.5)) / total)) + '%'
              }}
            >
              {covers.get(items[tip]?.title) || items[tip]?.title}
            </span>
          )}
        </nav>
        <div data-t='flow'>
          <button aria-label='上篇' onClick={() => step(-1)}>
            ←<span> 上篇</span>
          </button>
          <button aria-label='下篇' onClick={() => step(1)}>
            <span>下篇 </span>→
          </button>
        </div>
      </footer>
      <dialog
        ref={dialog}
        aria-label='全部篇目'
        onClose={() => sea.current?.suspend(false)}
        onClick={e => {
          if (
            e.target === dialog.current &&
            e.clientX < dialog.current.getBoundingClientRect().left
          )
            dialog.current.close()
        }}
      >
        <div>
          篇目　{pad(total)}
          <button aria-label='关闭' onClick={() => dialog.current.close()}>
            ×
          </button>
        </div>
        <input
          aria-label='搜索篇目'
          type='search'
          placeholder='搜索文章或分类'
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
        <nav>
          {routes
            .filter(r => r.name !== '未分类')
            .map(r => (
              <a key={r.name} href={'/category/' + encodeURIComponent(r.name)}>
                {r.name}
              </a>
            ))}
          {extra.map(l => (
            <a
              key={l.href}
              href={l.href}
              target='_blank'
              rel='noopener noreferrer'
            >
              {l.name} ↗
            </a>
          ))}
        </nav>
        {found.map((p, i) => (
          <a key={p.href} href={p.href}>
            <span>{pad(i + 1)}</span>
            {p.title}
          </a>
        ))}
        {!found.length && <p>没有匹配的文章</p>}
      </dialog>
    </main>
  )
}
