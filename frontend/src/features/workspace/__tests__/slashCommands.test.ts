import { describe, it, expect } from 'vitest';
import { slashCommandsFor } from '../SlashMenu';

describe('slash commands', () => {
  it('/hr finds the divider first', () => {
    const found = slashCommandsFor('hr', '', { templates: false, extract: false });
    expect(found[0]?.type).toBe('divider');
  });
});
