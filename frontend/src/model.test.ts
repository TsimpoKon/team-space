import {test,expect} from 'vitest';import {completion} from './model';
test('completion percentage',()=>expect(completion([{status:'done'},{status:'todo'}])).toBe(50));
test('empty board',()=>expect(completion([])).toBe(0));
