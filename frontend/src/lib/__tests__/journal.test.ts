import { describe, it, expect, beforeEach } from 'vitest';
import { parseISODate, readWorkspaceSession, writeWorkspaceSession } from '../journal';
import { localDay } from '../due';

describe('journal dates', () => {
  it('round-trips local dates', () => {
    expect(localDay(parseISODate('2026-03-01'))).toBe('2026-03-01');
  });
});

describe('workspace session', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('survives a restart of the app: the journal or the last note comes back from the device', () => {
    writeWorkspaceSession({ journal: true, docId: 'doc_a' });
    // A new tab or a restart of the installed app: this tab's state is gone
    sessionStorage.clear();
    expect(readWorkspaceSession()).toEqual({ journal: true, docId: 'doc_a' });
  });

  it("prefers this tab's own state", () => {
    writeWorkspaceSession({ journal: true, docId: 'doc_a' });
    sessionStorage.setItem('mindsift_view:workspace', JSON.stringify({ journal: false, docId: 'doc_b' }));
    expect(readWorkspaceSession()).toEqual({ journal: false, docId: 'doc_b' });
  });

  it('starts fresh without anything remembered', () => {
    expect(readWorkspaceSession()).toEqual({ journal: false, docId: null });
  });
});
