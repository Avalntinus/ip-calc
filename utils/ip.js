// IPv4 subnet math. Pure functions with no Zepp OS imports, so this file runs
// in the watch bundle and in `npm test` on Node.

const OCTET = /^\d{1,3}$/

export function parseIpv4(text) {
  if (typeof text !== 'string') return null
  const parts = text.trim().split('.')
  if (parts.length !== 4) return null
  const octets = []
  for (const part of parts) {
    if (!OCTET.test(part)) return null
    const n = Number(part)
    if (!Number.isInteger(n) || n < 0 || n > 255) return null
    octets.push(n)
  }
  return octets
}

export function ipToInt(octets) {
  return ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0
}

export function intToIp(value) {
  const n = value >>> 0
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.')
}

export function isValidPrefix(prefix) {
  return Number.isInteger(prefix) && prefix >= 0 && prefix <= 32
}

export function maskFor(prefix) {
  if (prefix === 0) return 0
  return (0xffffffff << (32 - prefix)) >>> 0
}

function inCidr(ip, cidr) {
  const slash = cidr.indexOf('/')
  const base = ipToInt(parseIpv4(cidr.slice(0, slash)))
  const mask = maskFor(Number(cidr.slice(slash + 1)))
  return ((ip & mask) >>> 0) === ((base & mask) >>> 0)
}

// Ordered from most specific to broadest; first match wins.
const SPECIAL = [
  ['0.0.0.0/8', 'This network'],
  ['10.0.0.0/8', 'Private Internet'],
  ['100.64.0.0/10', 'Shared address space'],
  ['127.0.0.0/8', 'Loopback'],
  ['169.254.0.0/16', 'Link-local'],
  ['172.16.0.0/12', 'Private Internet'],
  ['192.0.2.0/24', 'Documentation'],
  ['192.168.0.0/16', 'Private Internet'],
  ['198.51.100.0/24', 'Documentation'],
  ['203.0.113.0/24', 'Documentation'],
  ['224.0.0.0/4', 'Multicast'],
  ['240.0.0.0/4', 'Reserved']
]

export function scopeFor(ip) {
  if (ip === 0xffffffff) return 'Limited broadcast'
  for (const [cidr, label] of SPECIAL) {
    if (inCidr(ip, cidr)) return label
  }
  return 'Public'
}

export function classFor(ip) {
  const first = ip >>> 24
  if (first < 128) return 'A'
  if (first < 192) return 'B'
  if (first < 224) return 'C'
  if (first < 240) return 'D'
  return 'E'
}

export function formatHosts(value) {
  return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

export function formatRange(min, max) {
  return min === max ? intToIp(min) : intToIp(min) + ' – ' + intToIp(max)
}

export function calculate(octets, prefix) {
  if (!Array.isArray(octets) || octets.length !== 4 || !isValidPrefix(prefix)) return null
  for (const octet of octets) {
    if (!Number.isInteger(octet) || octet < 0 || octet > 255) return null
  }

  const ip = ipToInt(octets)
  const mask = maskFor(prefix)
  const wildcard = (~mask) >>> 0
  const network = (ip & mask) >>> 0
  const broadcast = (network | wildcard) >>> 0

  let hostMin
  let hostMax
  let hosts

  if (prefix <= 30) {
    hostMin = (network + 1) >>> 0
    hostMax = (broadcast - 1) >>> 0
    hosts = Math.pow(2, 32 - prefix) - 2
  } else if (prefix === 31) {
    // RFC 3021: both addresses are usable on a point-to-point /31.
    hostMin = network
    hostMax = broadcast
    hosts = 2
  } else {
    // /32 is a single host route.
    hostMin = ip
    hostMax = ip
    hosts = 1
  }

  return {
    octets: octets.slice(),
    ip,
    prefix,
    mask,
    wildcard,
    network,
    broadcast,
    hostMin,
    hostMax,
    hosts,
    className: classFor(ip),
    scope: scopeFor(ip),
    networkCidr: intToIp(network) + '/' + prefix
  }
}
