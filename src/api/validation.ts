import type { ContactUpdate, MessageInput } from './contracts.ts';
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
  const { name, expectedRevision, operationId } = objectWithFields(value, fields);
  if (typeof expectedRevision !== 'number' || !Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
    invalid('expectedRevision');
  }
  const update: ContactUpdate = { name: nonBlankString(name, 120, 'name'), expectedRevision };
  if (fields.length === 3) {
    if (typeof operationId !== 'string' || !identifierPattern.test(operationId)) invalid('operationId');
    update.operationId = operationId;
  }
  return update;
}

export function validateMessage(value: unknown): MessageInput {
  const { operationId, text } = objectWithFields(value, ['operationId', 'text']);
  if (typeof operationId !== 'string' || !identifierPattern.test(operationId)) invalid('operationId');
  return { operationId, text: nonBlankString(text, 4000, 'text') };
}
