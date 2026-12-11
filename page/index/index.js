// IP Calc: one fixed screen, no scroll.
//
//   [ 192 ][ 168 ][  1 ][ 10 ]     tap an octet to edit it
//          [ − ]  /24  [ + ]
//   ───────────────────────────
//          192.168.1.0/24
//      Class C · Private Internet
//             HOST RANGE
//      192.168.1.1 – 192.168.1.254
//   NETMASK          255.255.255.0
//   WILDCARD            0.0.0.255
//   BROADCAST         192.168.1.255
//   HOSTS/NET                   254
//
// All coordinates are designed against a 466x466 circle and scaled for other
// round sizes. Values are updated in place (setProperty), never rebuilt.
import {
  createWidget,
  widget,
  align,
  prop,
  getTextLayout,
  createKeyboard,
  deleteKeyboard,
  inputType
} from '@zos/ui'
import { getDeviceInfo } from '@zos/device'
import { setPageBrightTime } from '@zos/display'
import { setScrollLock } from '@zos/page'
import { showToast } from '@zos/interaction'
import { LocalStorage } from '@zos/storage'
import { calculate, intToIp, formatHosts, formatRange } from '../../utils/ip'

const storage = new LocalStorage()
const KEY = 'ipcalc.state'
const BASE = 466
const DEFAULT = { octets: [192, 168, 1, 10], prefix: 24 }

const COLOR = {
  bg: 0x000000,
  card: 0x1c1c1e,
  press: 0x2c2c2e,
  text: 0xffffff,
  label: 0x8e8e93,
  muted: 0x6c6c70,
  accent: 0x0a84ff,
  divider: 0x2c2c2e
}

const canType = typeof createKeyboard === 'function'
const numericType =
  inputType && inputType.NUM !== undefined
    ? inputType.NUM
    : inputType && inputType.CHAR

function defaultState() {
  return { octets: DEFAULT.octets.slice(), prefix: DEFAULT.prefix }
}

function loadState() {
  try {
    const raw = storage.getItem(KEY)
    if (!raw) return defaultState()
    const saved = JSON.parse(raw)
    if (!saved || !Array.isArray(saved.octets) || saved.octets.length !== 4) return defaultState()
    const octets = saved.octets.map(Number)
    if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return defaultState()
    const prefix = Number(saved.prefix)
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return defaultState()
    return { octets, prefix }
  } catch (e) {
    return defaultState()
  }
}

function saveState(state) {
  try {
    storage.setItem(KEY, JSON.stringify(state))
  } catch (e) {
    // A calculator must keep working even if storage is unavailable.
  }
}

Page({
  build() {
    const info = getDeviceInfo()
    this.W = info.width
    this.H = info.height
    this.scale = Math.min(this.W / BASE, this.H / BASE)
    this.ox = Math.round((this.W - BASE * this.scale) / 2)
    this.oy = Math.round((this.H - BASE * this.scale) / 2)
    this.state = loadState()

    setPageBrightTime({ brightTime: 60000 })
    setScrollLock({ lock: true })

    this.buildScreen()
    this.update()
  },

  // ---- geometry ----

  k(n) {
    return Math.max(1, Math.round(n * this.scale))
  },

  X(n) {
    return this.ox + Math.round(n * this.scale)
  },

  Y(n) {
    return this.oy + Math.round(n * this.scale)
  },

  fitSize(text, maxW, baseSize, minSize) {
    let size = baseSize
    while (size > minSize) {
      const width = getTextLayout(String(text), {
        text_size: size,
        text_width: 0,
        wrapped: 0
      }).width
      if (width <= maxW) return size
      size -= 1
    }
    return minSize
  },

  setValue(w, text, maxW, baseSize, minSize) {
    const size = this.fitSize(text, this.k(maxW), this.k(baseSize), this.k(minSize))
    w.setProperty(prop.MORE, { text, text_size: size })
  },

  // ---- static widgets ----

  buildScreen() {
    const W = this.W
    const T = (opts) => createWidget(widget.TEXT, opts)
    const R = (opts) => createWidget(widget.FILL_RECT, opts)
    const B = (opts) => createWidget(widget.BUTTON, opts)

    R({ x: 0, y: 0, w: W, h: this.H, color: COLOR.bg })

    T({
      x: 0,
      y: this.Y(44),
      w: W,
      h: this.k(16),
      text_size: this.k(13),
      color: COLOR.muted,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: 'IP CALC'
    })

    // Four numeric cells, each one a button.
    this.octetBtns = []
    for (let i = 0; i < 4; i++) {
      this.octetBtns.push(
        B({
          x: this.X(84 + i * 78),
          y: this.Y(76),
          w: this.k(64),
          h: this.k(56),
          radius: this.k(14),
          text: String(this.state.octets[i]),
          text_size: this.k(30),
          color: COLOR.text,
          normal_color: COLOR.card,
          press_color: COLOR.press,
          click_func: () => this.editOctet(i)
        })
      )
    }

    // Dots between the cells.
    for (let i = 0; i < 3; i++) {
      R({
        x: this.X(153 + i * 78),
        y: this.Y(102),
        w: this.k(4),
        h: this.k(4),
        radius: this.k(2),
        color: COLOR.label
      })
    }

    B({
      x: this.X(115),
      y: this.Y(137),
      w: this.k(62),
      h: this.k(48),
      radius: this.k(24),
      text: '−',
      text_size: this.k(26),
      color: COLOR.text,
      normal_color: COLOR.card,
      press_color: COLOR.press,
      click_func: () => this.stepPrefix(-1)
    })

    this.prefixBtn = B({
      x: this.X(187),
      y: this.Y(137),
      w: this.k(92),
      h: this.k(48),
      radius: this.k(24),
      text: '/' + this.state.prefix,
      text_size: this.k(26),
      color: COLOR.accent,
      normal_color: COLOR.card,
      press_color: COLOR.press,
      click_func: () => this.editPrefix()
    })

    B({
      x: this.X(289),
      y: this.Y(137),
      w: this.k(62),
      h: this.k(48),
      radius: this.k(24),
      text: '+',
      text_size: this.k(26),
      color: COLOR.text,
      normal_color: COLOR.card,
      press_color: COLOR.press,
      click_func: () => this.stepPrefix(1)
    })

    R({
      x: this.X(83),
      y: this.Y(192),
      w: this.k(300),
      h: this.k(1),
      color: COLOR.divider
    })

    this.networkText = T({
      x: 0,
      y: this.Y(200),
      w: W,
      h: this.k(40),
      text_size: this.k(32),
      color: COLOR.text,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: ''
    })

    this.captionText = T({
      x: 0,
      y: this.Y(242),
      w: W,
      h: this.k(18),
      text_size: this.k(16),
      color: COLOR.label,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: ''
    })

    T({
      x: 0,
      y: this.Y(266),
      w: W,
      h: this.k(14),
      text_size: this.k(13),
      color: COLOR.label,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: 'HOST RANGE'
    })

    this.rangeText = T({
      x: 0,
      y: this.Y(280),
      w: W,
      h: this.k(26),
      text_size: this.k(24),
      color: COLOR.text,
      align_h: align.CENTER_H,
      align_v: align.CENTER_V,
      text: ''
    })

    // Full-width detail rows. A 2x2 grid was too narrow for dotted netmasks:
    // `255.255.255.0` needs ~165px at 22px, which does not fit a 146px column.
    const detail = (rowY, labelText) => {
      T({
        x: this.X(98),
        y: this.Y(rowY),
        w: this.k(100),
        h: this.k(26),
        text_size: this.k(14),
        color: COLOR.label,
        align_h: align.LEFT,
        align_v: align.CENTER_V,
        text: labelText
      })
      return T({
        x: this.X(198),
        y: this.Y(rowY),
        w: this.k(170),
        h: this.k(26),
        text_size: this.k(22),
        color: COLOR.text,
        align_h: align.RIGHT,
        align_v: align.CENTER_V,
        text: ''
      })
    }

    R({
      x: this.X(98),
      y: this.Y(307),
      w: this.k(270),
      h: this.k(1),
      color: COLOR.divider
    })

    this.maskText = detail(308, 'NETMASK')
    this.wildcardText = detail(334, 'WILDCARD')
    this.broadcastText = detail(360, 'BROADCAST')
    this.hostsText = detail(386, 'HOSTS/NET')

    for (let i = 0; i < 3; i++) {
      R({
        x: this.X(98),
        y: this.Y(334 + i * 26),
        w: this.k(270),
        h: this.k(1),
        color: COLOR.divider
      })
    }
  },

  // ---- rendering ----

  update() {
    const r = calculate(this.state.octets, this.state.prefix)
    if (!r) return

    for (let i = 0; i < 4; i++) {
      this.octetBtns[i].text = String(this.state.octets[i])
    }
    this.prefixBtn.text = '/' + this.state.prefix

    this.setValue(this.networkText, r.networkCidr, 400, 32, 20)
    this.setValue(
      this.captionText,
      'Class ' + r.className + ' · ' + r.scope,
      420,
      16,
      12
    )
    this.setValue(this.rangeText, formatRange(r.hostMin, r.hostMax), 420, 24, 15)
    this.setValue(this.maskText, intToIp(r.mask), 170, 22, 16)
    this.setValue(this.wildcardText, intToIp(r.wildcard), 170, 22, 16)
    this.setValue(this.broadcastText, intToIp(r.broadcast), 170, 22, 16)
    this.setValue(this.hostsText, formatHosts(r.hosts), 170, 22, 16)
  },

  saveAndUpdate() {
    saveState(this.state)
    this.update()
  },

  // ---- input ----

  editOctet(i) {
    if (!canType) {
      showToast({ content: 'Butuh Zepp OS 4+' })
      return
    }
    try {
      createKeyboard({
        inputType: numericType,
        text: String(this.state.octets[i]),
        onComplete: (_, result) => {
          deleteKeyboard()
          const raw = String((result && result.data) || '').trim()
          if (!/^\d{1,3}$/.test(raw)) {
            showToast({ content: 'Isi 0-255' })
            return
          }
          const n = Number(raw)
          if (n > 255) {
            showToast({ content: 'Isi 0-255' })
            return
          }
          this.state.octets[i] = n
          this.saveAndUpdate()
        },
        onCancel: () => deleteKeyboard()
      })
    } catch (e) {
      showToast({ content: 'Keyboard tidak tersedia' })
    }
  },

  editPrefix() {
    if (!canType) {
      showToast({ content: 'Butuh Zepp OS 4+' })
      return
    }
    try {
      createKeyboard({
        inputType: numericType,
        text: String(this.state.prefix),
        onComplete: (_, result) => {
          deleteKeyboard()
          const raw = String((result && result.data) || '').trim()
          if (!/^\d{1,2}$/.test(raw)) {
            showToast({ content: 'Prefix 0-32' })
            return
          }
          const n = Number(raw)
          if (n > 32) {
            showToast({ content: 'Prefix 0-32' })
            return
          }
          this.state.prefix = n
          this.saveAndUpdate()
        },
        onCancel: () => deleteKeyboard()
      })
    } catch (e) {
      showToast({ content: 'Keyboard tidak tersedia' })
    }
  },

  stepPrefix(delta) {
    const next = Math.min(32, Math.max(0, this.state.prefix + delta))
    if (next === this.state.prefix) return
    this.state.prefix = next
    this.saveAndUpdate()
  }
})
