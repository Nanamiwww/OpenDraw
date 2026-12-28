// Exercise the actual bridge with a test double. No Wails runtime or registry.
import assert from 'node:assert/strict';
import { backend } from '../frontend/dist/js/backend.js';
import { nativeMessages } from '../frontend/dist/js/native-problems.js';

const calls = [];
const App = {
  OleRegister() { calls.push('default'); },
  OleRegisterCurrentUser() { calls.push('current'); },
  OleRegisterAllUsers() { calls.push('all'); },
};
globalThis.window = { go: { main: { App } } };
await backend.oleRegister();
for (const value of [false, null, 'true', 1, {}, [true]]) await backend.oleRegister(value);
await backend.oleRegisterCurrentUser();
await backend.oleRegister(true);
assert.deepEqual(calls, [...Array(7).fill('default'), 'current', 'all']);
for (const code of ['registration.identity', 'registration.location']) {
  App.OleRegisterAllUsers = () => Promise.reject({ code, unchanged: true });
  await assert.rejects(backend.oleRegister(true), error =>
    error.code === code && error.unchanged === true && error.message === nativeMessages[code]);
}
assert.equal(calls.length, 9, 'no implicit retry with a different scope');
console.log('Office registration scope and localized bridge failures passed.');
