import type { RepoMarkRepo } from '@/components/repo/RepoMark'
import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { useAppStore } from '@/store'
import {
  usePaletteTabInputs,
  usePaletteWorkspaceRecords
} from '@/components/worktree-jump/state/use-worktree-jump-palette-store-state'
import {
  selectPaletteIndexStatusSnapshot,
  selectPaletteStatusInputs
} from '@/components/worktree-jump/state/worktree-jump-palette-status-inputs'
import { usePaletteLiveTitleUpdates } from '@/components/worktree-jump/tabs/use-palette-live-title-updates'
import { useStructuredChatTabNames } from '@/runtime/native-chat/naming/structured-chat-name-observation'
import { createWorkspaceTabPaletteIndex } from '@/lib/workspace/search/tabs/workspace-tab-palette-index'
import type { SearchableWorkspaceTab } from '@/lib/workspace/search/tabs/workspace-tab-search-types'
import {
  getPaletteWorktreeIdentity,
  resolvePaletteRepoForWorktree
} from '@/lib/workspace/search/palette-repo-resolution'
import { resolveWorktreeDisplayName } from '@/lib/workspace/display/worktree-default-display-name'
import { getRepoHostIdentity } from '../../../../../shared/repository/repo-host-identity'
import { isRepoHiddenFromProjects } from '../../../../../shared/project/catalog/hidden-projects'
import { projectGroupIdFromRepoId } from '../../../../../shared/folder-workspaces/folder-workspace-worktree'
import type { Worktree } from '../../../../../shared/worktree/types'

export type Session = SearchableWorkspaceTab & { id: string }
export type Project = {
  id: string
  name: string
  repo?: RepoMarkRepo
  workspaces: Worktree[]
  sessions: Session[]
}

export function sessionKey(workspace: Worktree, tabId: string): string {
  return JSON.stringify([getPaletteWorktreeIdentity(workspace), tabId])
}

const worktreeOrder = new Map<string, number>()

function readAgentStatusSnapshot() {
  return selectPaletteIndexStatusSnapshot(useAppStore.getState(), true).agentStatusByPaneKey
}

export function useSessionProjects(): Project[] {
  const { recordWorkspaces: worktrees, repos, projectGroups } = usePaletteWorkspaceRecords(true)
  const repoMap = useMemo(() => new Map(repos.map((repo) => [repo.id, repo])), [repos])
  const repoMapByHostIdentity = useMemo(
    () => new Map(repos.map((repo) => [getRepoHostIdentity(repo), repo])),
    [repos]
  )
  const index = useMemo(() => createWorkspaceTabPaletteIndex(), [])
  const chatNames = useStructuredChatTabNames()
  const { dirtyWorktrees } = usePaletteLiveTitleUpdates(true)
  const inputs = usePaletteTabInputs(true)
  const status = useAppStore(useShallow((s) => selectPaletteStatusInputs(s, true)))
  const generatedTitlesEnabled = useAppStore((s) => s.settings?.tabAutoGenerateTitle === true)
  return useMemo(() => {
    const positions = new Map(repos.map((repo, i) => [repo, i]))
    const projects = new Map<string, Project>()
    const byWorkspace = new Map<Worktree, Project>()
    const position = (workspace: Worktree) => {
      const repo = resolvePaletteRepoForWorktree(workspace, repoMap, repoMapByHostIdentity)
      return repo ? (positions.get(repo) ?? repos.length) : repos.length
    }
    for (const workspace of worktrees.toSorted((a, b) => position(a) - position(b))) {
      const repo = resolvePaletteRepoForWorktree(workspace, repoMap, repoMapByHostIdentity)
      if (isRepoHiddenFromProjects(repo)) {
        continue
      }
      const groupId = repo?.projectGroupId ?? projectGroupIdFromRepoId(workspace.repoId)
      const group = projectGroups.find((g) => g.id === groupId)
      const id = group
        ? `group:${group.id}`
        : `project:${repo ? getRepoHostIdentity(repo) : workspace.repoId}`
      const name = group?.name ?? repo?.displayName ?? resolveWorktreeDisplayName(workspace)
      const project: Project = projects.get(id) ?? {
        id,
        name,
        repo: group ? undefined : repo,
        workspaces: [],
        sessions: []
      }
      project.workspaces.push(workspace)
      projects.set(id, project)
      byWorkspace.set(workspace, project)
    }
    const entries = index(
      {
        ...inputs,
        ...status,
        generatedTitlesEnabled,
        worktrees,
        repoMap,
        repoMapByHostIdentity,
        worktreeOrder,
        chatNames,
        agentStatusByPaneKey: readAgentStatusSnapshot()
      },
      dirtyWorktrees
    )
    for (const entry of entries) {
      const { tab, worktree } = entry
      if (tab.contentType !== 'terminal' && tab.contentType !== 'agent-session') {
        continue
      }
      byWorkspace.get(worktree)?.sessions.push({ ...entry, id: sessionKey(worktree, tab.id) })
    }
    return [...projects.values()]
  }, [
    worktrees,
    repos,
    repoMap,
    repoMapByHostIdentity,
    projectGroups,
    index,
    inputs,
    status,
    generatedTitlesEnabled,
    chatNames,
    dirtyWorktrees
  ])
}
