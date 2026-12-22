<?php

namespace App\Policies;

use App\Models\Task;
use App\Models\User;
use App\Policies\Concerns\ScopedAuthorization;

/**
 * Scope 'own' on a task:
 *
 *   view             → assignee, creator, the case's responsible lawyer, or a
 *                      member of the case team (the PHP twin of Task::scopeVisibleTo)
 *   update           → assignee, creator, or the case's responsible lawyer
 *   start, complete  → the assignee only
 *   delete           → `tasks.delete` (unscoped) AND — unless the user sees
 *                      every task (tasks.view at 'all') — assignee, creator or
 *                      the case's responsible lawyer
 */
class TaskPolicy
{
    use ScopedAuthorization;

    public function viewAny(User $user): bool
    {
        return $user->hasPermission('tasks.viewAny');
    }

    public function view(User $user, Task $task): bool
    {
        return $this->allow($user, 'tasks.view', fn () => $this->isOwner($user, $task)
            || ($task->caseForAccess()?->isHandledBy($user) ?? false));
    }

    public function create(User $user): bool
    {
        return $user->hasPermission('tasks.create');
    }

    public function update(User $user, Task $task): bool
    {
        return $this->allow($user, 'tasks.update', fn () => $this->isOwnerOrCaseLawyer($user, $task));
    }

    public function complete(User $user, Task $task): bool
    {
        // Completion ownership is narrower: the assignee only (not the creator).
        return $this->allow($user, 'tasks.complete', $task->assigned_to === $user->id);
    }

    /**
     * Move a task into `in_progress`. Reuses `tasks.update` — starting work is a
     * change to the record, not a distinct privilege — with the same ownership
     * rule as `complete`: under scope 'own' only the assignee qualifies (not the
     * creator), while a scope-'all' holder may start any task on someone's
     * behalf. The state gate (`new` only) lives in TaskService::start().
     */
    public function start(User $user, Task $task): bool
    {
        return $this->allow($user, 'tasks.update', $task->assigned_to === $user->id);
    }

    /**
     * `tasks.delete` is an unscoped permission, so it used to delete ANY task
     * whose id the holder could guess. The row rule now comes from the user's
     * view scope: office-wide viewers delete any task, everybody else only a
     * task they own or one on a case they are the responsible lawyer of.
     */
    public function delete(User $user, Task $task): bool
    {
        if (! $user->hasPermission('tasks.delete')) {
            return false;
        }

        return $user->permissionScope('tasks.view') === 'all'
            || $this->isOwnerOrCaseLawyer($user, $task);
    }

    /** A task is "owned" by its assignee or its creator. */
    private function isOwner(User $user, Task $task): bool
    {
        return $task->assigned_to === $user->id || $task->created_by === $user->id;
    }

    private function isOwnerOrCaseLawyer(User $user, Task $task): bool
    {
        return $this->isOwner($user, $task)
            || ($task->caseForAccess()?->isLawyer($user) ?? false);
    }
}
