import { expect, it } from 'vitest';
import fixtures from '../fixtures/project-filter.json' with { type: 'json' };
import { projectFilter } from './project-filter.js';

const projects = ['a1', 'a2', 'b1'].map((id) => ({ id, scope_id: id.charAt(0) }));

it.each(fixtures)('$name', ({ selected, scope, project, visible, defaultId }) => {
  const filter = projectFilter(projects, selected);
  expect(filter.visible({ scope_id: scope, project_id: project })).toBe(visible);
  expect(filter.defaultFor(scope)).toBe(defaultId ?? undefined);
});
