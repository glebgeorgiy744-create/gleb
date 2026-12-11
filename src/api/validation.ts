import type { ContactDetails, ContactUpdate, DraftUpdate, MessageInput, Preferences } from './contracts.ts';
import { HttpError } from '../server/errors.ts';

export const identifierPattern = /^[A-Za-z0-9_-]{1,64}$/;

function invalid(field: string): never {
  throw new HttpError(400, 'invalid_input', 'Invalid field or structure: ' + field + '.');
}

function objectWithFields(value: unknown, fields: string[]): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) invalid('body');
  const data = value as Record<string, unknown>;
  if (Object.keys(data).length !== fields.length || !fields.every(field => Object.hasOwn(data, field))) {
    invalid('body');
  }
  return data;
}

function nonBlankString(value: unknown, limit: number, field: string): string {
  if (typeof value !== 'string' || value.length > limit || value.trim().length === 0) invalid(field);
  return value;
}

export function validateContactUpdate(value: unknown): ContactUpdate {
  const fields = ['name', 'expectedRevision'];
  if (value && typeof value === 'object' && Object.hasOwn(value, 'operationId')) fields.push('operationId');
  if (value && typeof value === 'object' && Object.hasOwn(value, 'details')) fields.push('details');
  const { name, expectedRevision, operationId, details } = objectWithFields(value, fields);
  if (typeof expectedRevision !== 'number' || !Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
    invalid('expectedRevision');
  }
  const update: ContactUpdate = { name: nonBlankString(name, 120, 'name'), expectedRevision };
  if (fields.includes('operationId')) {
    if (typeof operationId !== 'string' || !identifierPattern.test(operationId)) invalid('operationId');
    update.operationId = operationId;
  }
  if (fields.includes('details')) {
    const data = objectWithFields(details, ['source', 'character', 'history', 'mode', 'localAbout', 'useProfile']);
    for (const key of ['source', 'character', 'history', 'localAbout']) {
      if (typeof data[key] !== 'string' || data[key].length > 4000) invalid(key);
    }
    if (!['ru', 'en', 'learn'].includes(data.mode as string) || typeof data.useProfile !== 'boolean') invalid('details');
    const { source, character, history, mode, localAbout, useProfile } = data as unknown as ContactDetails;
    update.details = { source, character, history, mode, localAbout, useProfile };
  }
  return update;
}

export function validateDraft(value: unknown): DraftUpdate {
  const { operationId, expected, text } = objectWithFields(value, ['operationId', 'expected', 'text']);
  if (typeof operationId !== 'string' || !identifierPattern.test(operationId)) invalid('operationId');
  if (typeof expected !== 'string' || !/^[0-9a-f]{64}$/.test(expected)) invalid('expected');
  if (typeof text !== 'string' || text.length > 4000) invalid('text');
  return { operationId, expected, text };
}

export function validatePreferences(value: unknown): { expected: Preferences; values: Preferences } {
  const { expected, values } = objectWithFields(value, ['expected', 'values']);
  function parse(input: unknown): Preferences {
    if (!input || typeof input !== 'object' || Array.isArray(input)) invalid('preferences');
    const data = Object.entries(input);
    const options: Record<string, string[]> = {
      english: ['', 'Не определён', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2'],
      theme: ['', 'light', 'dark'], notificationSound: ['', 'sound', 'silent'],
      interfaceScale: ['', '90', '100', '110', '120', '130'],
    };
    if (!data.length) invalid('preferences');
    for (const [key, text] of data) {
      if (typeof text !== 'string' || (key === 'about' ? text.length > 2000
        : !Object.hasOwn(options, key) || !options[key].includes(text))) invalid('preferences');
    }
    return Object.fromEntries(data);
  }
  const prior = parse(expected);
  const next = parse(values);
  if (Object.keys(prior).length !== Object.keys(next).length ||
      !Object.keys(next).every(key => Object.hasOwn(prior, key))) invalid('preferences');
  return { expected: prior, values: next };
}

export function validateMessage(value: unknown): MessageInput {
  const { operationId, text } = objectWithFields(value, ['operationId', 'text']);
  if (typeof operationId !== 'string' || !identifierPattern.test(operationId)) invalid('operationId');
  return { operationId, text: nonBlankString(text, 4000, 'text') };
}
