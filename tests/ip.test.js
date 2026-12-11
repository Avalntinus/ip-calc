import test from 'node:test'
import assert from 'node:assert/strict'
import {
  calculate,
  parseIpv4,
  intToIp,
  maskFor,
  formatHosts,
  formatRange
} from '../utils/ip.js'

function subnet(octets, prefix) {
  const r = calculate(octets, prefix)
  assert.ok(r, `calculate(${octets.join('.')}, ${prefix}) returned null`)
  return {
    mask: intToIp(r.mask),
    wildcard: intToIp(r.wildcard),
    network: intToIp(r.network),
    cidr: r.networkCidr,
    broadcast: intToIp(r.broadcast),
    range: formatRange(r.hostMin, r.hostMax),
    hosts: r.hosts,
    className: r.className,
    scope: r.scope
  }
}

test('parseIpv4 accepts dotted decimal and rejects junk', () => {
  assert.deepEqual(parseIpv4('192.168.1.10'), [192, 168, 1, 10])
  assert.deepEqual(parseIpv4(' 0.0.0.0 '), [0, 0, 0, 0])
  assert.equal(parseIpv4('192.168.1'), null)
  assert.equal(parseIpv4('192.168.1.256'), null)
  assert.equal(parseIpv4('192.168.1.-1'), null)
  assert.equal(parseIpv4('192.168.1.a'), null)
  assert.equal(parseIpv4(''), null)
})

test('maskFor covers the edges', () => {
  assert.equal(intToIp(maskFor(0)), '0.0.0.0')
  assert.equal(intToIp(maskFor(8)), '255.0.0.0')
  assert.equal(intToIp(maskFor(24)), '255.255.255.0')
  assert.equal(intToIp(maskFor(31)), '255.255.255.254')
  assert.equal(intToIp(maskFor(32)), '255.255.255.255')
})

test('classic /24 matches ipcalc', () => {
  assert.deepEqual(subnet([192, 168, 1, 10], 24), {
    mask: '255.255.255.0',
    wildcard: '0.0.0.255',
    network: '192.168.1.0',
    cidr: '192.168.1.0/24',
    broadcast: '192.168.1.255',
    range: '192.168.1.1 – 192.168.1.254',
    hosts: 254,
    className: 'C',
    scope: 'Private Internet'
  })
})

test('/25 splits at the 128 boundary', () => {
  assert.deepEqual(subnet([192, 168, 1, 10], 25), {
    mask: '255.255.255.128',
    wildcard: '0.0.0.127',
    network: '192.168.1.0',
    cidr: '192.168.1.0/25',
    broadcast: '192.168.1.127',
    range: '192.168.1.1 – 192.168.1.126',
    hosts: 126,
    className: 'C',
    scope: 'Private Internet'
  })
  assert.equal(subnet([192, 168, 1, 130], 25).network, '192.168.1.128')
  assert.equal(subnet([192, 168, 1, 130], 25).broadcast, '192.168.1.255')
})

test('/30 has two usable hosts', () => {
  assert.deepEqual(subnet([192, 168, 1, 10], 30), {
    mask: '255.255.255.252',
    wildcard: '0.0.0.3',
    network: '192.168.1.8',
    cidr: '192.168.1.8/30',
    broadcast: '192.168.1.11',
    range: '192.168.1.9 – 192.168.1.10',
    hosts: 2,
    className: 'C',
    scope: 'Private Internet'
  })
})

test('/31 uses both addresses (RFC 3021)', () => {
  const r = subnet([192, 168, 1, 10], 31)
  assert.equal(r.network, '192.168.1.10')
  assert.equal(r.broadcast, '192.168.1.11')
  assert.equal(r.range, '192.168.1.10 – 192.168.1.11')
  assert.equal(r.hosts, 2)
})

test('/32 is a single host route', () => {
  const r = subnet([192, 168, 1, 10], 32)
  assert.equal(r.network, '192.168.1.10')
  assert.equal(r.broadcast, '192.168.1.10')
  assert.equal(r.range, '192.168.1.10')
  assert.equal(r.hosts, 1)
})

test('/0 spans the whole IPv4 space', () => {
  const r = subnet([0, 0, 0, 0], 0)
  assert.equal(r.mask, '0.0.0.0')
  assert.equal(r.wildcard, '255.255.255.255')
  assert.equal(r.network, '0.0.0.0')
  assert.equal(r.broadcast, '255.255.255.255')
  assert.equal(r.range, '0.0.0.1 – 255.255.255.254')
  assert.equal(r.hosts, 4294967294)
  assert.equal(formatHosts(r.hosts), '4,294,967,294')
})

test('private, loopback, link-local and multicast tags', () => {
  assert.equal(subnet([10, 0, 0, 1], 8).scope, 'Private Internet')
  assert.equal(subnet([172, 16, 5, 4], 12).scope, 'Private Internet')
  assert.equal(subnet([172, 16, 5, 4], 12).cidr, '172.16.0.0/12')
  assert.equal(subnet([172, 16, 5, 4], 12).broadcast, '172.31.255.255')
  assert.equal(subnet([127, 0, 0, 1], 8).scope, 'Loopback')
  assert.equal(subnet([169, 254, 1, 1], 16).scope, 'Link-local')
  assert.equal(subnet([224, 0, 0, 1], 4).scope, 'Multicast')
  assert.equal(subnet([8, 8, 8, 8], 32).scope, 'Public')
  assert.equal(subnet([255, 255, 255, 255], 32).scope, 'Limited broadcast')
})

test('invalid prefixes and octets return null', () => {
  assert.equal(calculate([192, 168, 1, 10], 33), null)
  assert.equal(calculate([192, 168, 1, 10], -1), null)
  assert.equal(calculate([192, 168, 1, 10], 24.5), null)
  assert.equal(calculate([192, 168, 1, 256], 24), null)
  assert.equal(calculate([192, 168, 1], 24), null)
})
