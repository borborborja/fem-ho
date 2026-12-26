/**
 * Els tipus del domini, **derivats del contracte** (regla 5).
 *
 * Cap d'aquests es declara a mà: tots surten d'`openapi.yaml` a través dels tipus
 * generats. Escriure'n un de propi seria tenir dues definicions de la mateixa cosa i
 * garantir que un dia divergeixin sense que res falli.
 */

import type { components, operations } from '@fem-ho/contracts';

type S = components['schemas'];

export type Task = S['Task'];
export type Scope = S['Scope'];
/** Com es comporta un àmbit: registre, horari, tipologies i com se'n diu d'un projecte. */
export type ScopeSettings = S['ScopeSettings'];
export type ScopeSettingsPage =
  operations['listScopeSettings']['responses'][200]['content']['application/json'];
/** En què es va anar el temps. **No és una etiqueta**: n'hi ha una per tasca (P27). */
export type TaskType = S['TaskType'];
export type Project = S['Project'];
export type Label = S['Label'];
export type Member = S['Member'];
export type Subtask = S['Subtask'];
export type Comment = S['Comment'];
export type Checklist = S['Checklist'];
export type ChecklistItem = S['ChecklistItem'];
export type Calendar = S['Calendar'];
export type EventOccurrence = S['EventOccurrence'];
export type CalendarTaskSuggestion = S['CalendarTaskSuggestion'];
export type CalendarSuggestionSnapshot = S['CalendarSuggestionSnapshot'];
export type CalendarSuggestionCommand = S['CalendarSuggestionCommand'];
export type CalendarSuggestionOccurrence = S['CalendarSuggestionOccurrence'];
export type CalendarSuggestionResult = S['CalendarSuggestionResult'];
export type Board = S['Board'];
export type TaskPage = S['TaskPage'];
export type Inbox = S['Inbox'];
/** El que arriba d'una font a la bústia. **No és un `Task`**: no té estat ni posició. */
export type InboxEvent = S['InboxEvent'];
export type Dashboard = S['Dashboard'];
export type ActivityEntry = S['ActivityEntry'];
export type ApiTokenSummary = S['ApiTokenSummary'];
export type ShareSummary = S['ShareSummary'];
export type ShareAccess = S['ShareAccess'];
export type Agent = S['Agent'];
export type AdminUser = S['AdminUser'];
export type UserProfile = S['UserProfile'];
export type UserSettings = S['UserSettings'];
export type Me = S['Me'];
export type Info = S['Info'];
export type UpdateStatus = S['UpdateStatus'];
export type QuickAddResult = S['QuickAddResult'];
/** El correu com a font. Un compte és **d'una persona**, no d'un àmbit. */
export type MailAccount = S['MailAccount'];
export type MailRule = S['MailRule'];
export type MailTestResult = S['MailTestResult'];
/** Un correu a la bústia. **No és un `Task`**: no té estat ni posició. */
export type InboxMail = S['InboxMail'];

export type Theme = UserProfile['theme'];
export type Accent = UserProfile['accent'];
export type InboxPosition = NonNullable<UserSettings['inbox_position']>;
