import type { MaintenanceTask } from '../lib/scheduler.js';
import { purgeStaleActivity } from './purgeStaleActivity.js';
import { removeEmptyUsers } from './removeEmptyUsers.js';

/**
 * Every task this process runs. To add one, write a `MaintenanceTask` next to the others and list it here.
 *
 * Not implemented yet: applying pending deletions whose date has passed. It waits on the pending deletions
 * table from the deferred deletion work, and becomes a third entry in this list.
 */
export const tasks: readonly MaintenanceTask[] = [purgeStaleActivity, removeEmptyUsers];
