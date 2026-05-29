// CommonJS shim — delegates to the ESM build via dynamic import.
// Usage: const AcumenLogs = require('@acumenlogs/sdk')

let _instance;

function getInstance() {
  if (!_instance) {
    _instance = import('./index.js').then((m) => m.default);
  }
  return _instance;
}

module.exports = new Proxy(
  {},
  {
    get(_target, prop) {
      return (...args) => getInstance().then((sdk) => sdk[prop]?.(...args));
    },
  }
);
