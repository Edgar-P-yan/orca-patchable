import { RepoMark } from '@/components/repo/RepoMark'
import { useTranslate } from '@/i18n/use-translate'
import { useState } from 'react'
import { ArrowLeft, Plus, Terminal } from 'lucide-react'
import { useAppStore } from '@/store'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip'
import { QuickLaunchAgentMenuItems } from '@/components/agent/launch-menu/AgentMenuItems'
import { createNewTerminalTab } from '@/components/terminal/tab-lifecycle/terminal-tab-create'
import { focusTerminalTabSurface } from '@/components/terminal-pane/input/focus/focus-terminal-tab-surface'
import { activateAndRevealWorkspace } from '@/lib/workspace/activation/worktree-activation'
import {
  getPaletteWorktreeExecutionHostId,
  getPaletteWorktreeIdentity
} from '@/lib/workspace/search/palette-repo-resolution'
import { resolveWorktreeDisplayName } from '@/lib/workspace/display/worktree-default-display-name'
import type { Worktree } from '../../../../../shared/worktree/types'
import { assignSession, useSessionLayout, type Group } from './session-layout'
import { sessionKey, type Project } from './use-session-projects'

export function NewSessionMenu({ group, projects }: { group: Group; projects: Project[] }) {
  const t = useTranslate()
  const [target, setTarget] = useState<Worktree | null>(null)
  const label = t('sessions.start', 'New session in {{name}}', { name: group.name })
  function activateTarget() {
    return (
      !!target &&
      !!activateAndRevealWorkspace(target.id, {
        executionHostId: getPaletteWorktreeExecutionHostId(target),
        providesInitialSurface: true,
        revealInSidebar: false,
        clearSidebarFilters: false
      })
    )
  }
  function created(tabId: string) {
    if (!target) {
      return
    }
    useSessionLayout.getState().update((layout) => {
      const next = group.project
        ? layout
        : assignSession(layout, sessionKey(target, tabId), group.id)
      return { ...next, folded: next.folded.filter((id) => id !== group.id) }
    })
  }
  const sources = group.project ? [group.project] : projects
  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (!open) {
          setTarget(null)
        }
      }}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost-muted" size="icon-xs" aria-label={label}>
              <Plus className="size-3.5" />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="start" side="right" className="w-64 max-h-[65vh]">
        {target ? (
          <>
            <DropdownMenuItem
              onSelect={(event) => {
                event.preventDefault()
                setTarget(null)
              }}
            >
              <ArrowLeft />
              <span className="truncate">{resolveWorktreeDisplayName(target)}</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                if (activateTarget()) {
                  createNewTerminalTab(target.id, undefined, { onTabCreated: created })
                }
              }}
            >
              <Terminal />
              {t('sessions.terminal', 'Terminal')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <QuickLaunchAgentMenuItems
              worktreeId={target.id}
              workspaceExecutionHostId={getPaletteWorktreeExecutionHostId(target)}
              onTabCreated={created}
              onFocusTerminal={(id) => focusTerminalTabSurface(id)}
              canSendPrompt={activateTarget}
            />
          </>
        ) : (
          sources.map((project) => (
            <div key={project.id}>
              <DropdownMenuLabel>
                <span className="flex items-center gap-1.5">
                  {project.repo && <RepoMark repo={project.repo} size="md" />}
                  <span className="truncate">{project.name}</span>
                </span>
              </DropdownMenuLabel>
              {project.workspaces.map((workspace) => (
                <DropdownMenuItem
                  key={getPaletteWorktreeIdentity(workspace)}
                  onSelect={(event) => {
                    event.preventDefault()
                    setTarget(workspace)
                  }}
                >
                  <span className="min-w-0">
                    <span className="block truncate">{resolveWorktreeDisplayName(workspace)}</span>
                    <span className="block truncate text-xs text-muted-foreground" dir="rtl">
                      {workspace.path}
                    </span>
                  </span>
                </DropdownMenuItem>
              ))}
            </div>
          ))
        )}
        {!sources.length && (
          <DropdownMenuItem onSelect={() => useAppStore.getState().openModal('add-repo')}>
            {t('sessions.add', 'Add project')}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
