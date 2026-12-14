const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const policy = vm.runInNewContext(fs.readFileSync(__dirname + '/dist/data.js', 'utf8') +
  '\n({allocate, evaluateCosts, SCENARIOS})');

const example = policy.evaluateCosts(.92, 'High', 'balanced', true);
assert.equal(example.cost.inspect, .232);
assert.equal(example.cost.wait, .412);
assert.equal(example.advantage, .18);
assert.ok(policy.evaluateCosts(.92, 'Low', 'balanced', true).cost.wait < example.cost.wait);
const april = policy.allocate(1, 5);
const stale = april.find(s => s.id === 8);
assert.ok(stale.stale && stale.q === 0);
assert.equal(stale.prob, policy.allocate(0, 5).find(s => s.id === 8).prob);
assert.equal(april.find(s => s.id === 14).reason, 'blocked');
assert.equal(policy.allocate(1, 7).find(s => s.id === 14).action, 'inspect');

let cases = 0;
for (const scenario of Object.keys(policy.SCENARIOS))
for (const month of [0, 1])
for (const final of [true, false])
for (let k = 0; k <= 20; k++) {
  const sites = policy.allocate(month, k, scenario, final);
  assert.equal(sites.length, 20);
  assert.equal(sites.filter(s => s.action === 'inspect').length,
    Math.min(k, sites.filter(s => s.advantage > 0).length));
  sites.forEach((s, i) => {
    const prev = sites[i - 1];
    assert.ok(!prev || prev.advantage > s.advantage ||
      (prev.advantage === s.advantage && prev.id < s.id));
    assert.equal(s.waitEligible, !final && s.waited < 3);
    assert.equal(s.cost.wait === null, !s.waitEligible);
    const best = Math.min(s.cost.wait ?? Infinity, s.cost.defer);
    assert.ok(Math.abs(best - s.cost.inspect - s.advantage) < 1e-8);
    if (s.action === 'inspect') assert.ok(i < k && s.advantage > 0);
    else assert.equal(s.cost[s.action], best);
    assert.equal(s.reason === 'blocked', !s.waitEligible && s.advantage > 0 && i >= k);
  });
  cases++;
}
console.log(cases + ' allocation cases passed');
