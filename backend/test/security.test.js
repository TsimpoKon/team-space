import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hash,verify,sign,identity} from '../src/security.js';
process.env.JWT_SECRET='test-only-secret-longer-than-32-characters';
test('salted passwords',()=>{const h=hash('test-password');assert.ok(verify('test-password',h));assert.ok(!verify('wrong',h));assert.notEqual(h,hash('test-password'));});
test('JWT identity and tampering',()=>{const t=sign(42);assert.equal(identity(t),42);assert.throws(()=>identity(t+'x'));});
