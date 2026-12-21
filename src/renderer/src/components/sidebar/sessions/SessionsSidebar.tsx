import { translate } from '@/i18n/i18n'
import { useTranslate } from '@/i18n/use-translate'
import { useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Ellipsis,
  Folder,
  FolderTree,
  Pin,
  Layers,
  MessageSquare,
  Pencil,
  Plus,
  Terminal,
  X
} from 'lucide-react'
import { toast } from 'sonner'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel
} from '@/components/ui/dropdown-menu'
import { RepoMark } from '@/components/repo/RepoMark'
import {
  ContextMenuItem,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger
} from '@/components/ui/context-menu'
import { SessionContextMenu } from './SessionContextMenu'
import { cn } from '@/lib/class-names'
import { activateWorkspaceTabPaletteResult } from '@/lib/workspace/search/tabs/workspace-tab-palette-activation'
import { getUnifiedTabPaletteExecutionHostId } from '@/lib/workspace/ownership/unified-tab-host-ownership'
import { resolveWorktreeDisplayName } from '@/lib/workspace/display/worktree-default-display-name'
import { createNonSecureContextUuid } from '../../../../../shared/identifiers/non-secure-context-uuid'
import { NewSessionMenu } from './NewSessionMenu'
import { useSessionProjects, type Session } from './use-session-projects'
import {
  assignSession,
  move,
  removeSection,
  sessionGroups,
  useSessionLayout,
  type Group
} from './session-layout'

function activate({ tab, worktree }: Session) {
  const result = activateWorkspaceTabPaletteResult({
    tabId: tab.id,
    contentType: tab.contentType,
    entityId: tab.entityId,
    groupId: tab.groupId,
    worktreeId: tab.worktreeId,
    executionHostId: getUnifiedTabPaletteExecutionHostId(tab, worktree)
  })
  if (result.status === 'failed') {
    toast.error(translate('sessions.missing', 'This session is no longer available'))
  }
}

function Options({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <DropdownMenu>
      <span className="inline-flex shrink-0 can-hover:opacity-0 group-hover/row:opacity-100 focus-within:opacity-100 has-[[data-state=open]]:opacity-100">
        <DropdownMenuTrigger asChild>
          <Button variant="ghost-muted" size="icon-xs" aria-label={label}>
            <Ellipsis className="size-4" />
          </Button>
        </DropdownMenuTrigger>
      </span>
      <DropdownMenuContent side="right" align="start" className="max-h-[65vh] max-w-64">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Reorder({
  items,
  index,
  list,
  context
}: {
  items: { id: string }[]
  index: number
  list: string
  context?: boolean
}) {
  const Item = context ? ContextMenuItem : DropdownMenuItem
  const t = useTranslate()
  const update = useSessionLayout((s) => s.update)
  if (items.length < 2) {
    return null
  }
  const shift = (delta: number) =>
    update((layout) =>
      move(
        layout,
        list,
        items.map((item) => item.id),
        index,
        delta
      )
    )
  return (
    <>
      <Item disabled={index === 0} onSelect={() => shift(-1)}>
        <ArrowUp />
        {t('sessions.up', 'Move up')}
      </Item>
      <Item disabled={index === items.length - 1} onSelect={() => shift(1)}>
        <ArrowDown />
        {t('sessions.down', 'Move down')}
      </Item>
    </>
  )
}

type Edit = { name: string; section?: string; session?: string }

function SessionRow({
  group,
  session,
  index,
  edit
}: {
  group: Group
  session: Session
  index: number
  edit: (draft: Edit) => void
}) {
  const t = useTranslate()
  const { layout, update } = useSessionLayout()
  const { title, tab, worktree, occupantAgent, isCurrentTab } = session
  const context = [session.repoName, resolveWorktreeDisplayName(worktree)]
    .filter(Boolean)
    .join(' / ')
  const Icon = tab.contentType === 'terminal' ? Terminal : MessageSquare
  const destinations = (Item: typeof DropdownMenuItem | typeof ContextMenuItem) => (
    <>
      {!group.project && (
        <Item onSelect={() => update((l) => assignSession(l, session.id))}>
          <Folder />
          {t('sessions.back', 'Back to project')}
        </Item>
      )}
      {layout.sections
        .filter((s) => s.id !== group.id)
        .map((section) => (
          <Item
            key={section.id}
            onSelect={() => update((l) => assignSession(l, session.id, section.id))}
          >
            <Layers />
            <span className="truncate">{section.name}</span>
          </Item>
        ))}
      <Item onSelect={() => edit({ name: '', session: session.id })}>
        <Plus />
        {t('sessions.newMenu', 'New section…')}
      </Item>
    </>
  )
  const order = { items: group.sessions, index, list: group.id }
  return (
    <SessionContextMenu
      session={session}
      onActivate={() => activate(session)}
      actions={
        <>
          <Reorder {...order} context />
          <ContextMenuSub>
            <ContextMenuSubTrigger>
              <Layers className="size-3.5" />
              {t('sessions.move', 'Move to')}
            </ContextMenuSubTrigger>
            <ContextMenuSubContent className="max-h-[65vh] max-w-64">
              {destinations(ContextMenuItem)}
            </ContextMenuSubContent>
          </ContextMenuSub>
        </>
      }
    >
      <div
        data-current={isCurrentTab || undefined}
        className={cn(
          'group/row flex items-center rounded-md pr-1 text-[13px] hover:bg-worktree-sidebar-accent',
          isCurrentTab && 'bg-worktree-sidebar-accent text-worktree-sidebar-accent-foreground'
        )}
      >
        <button
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md py-1.5 pl-6 text-left focus-visible:ring-inset focus-visible:ring-1 focus-visible:ring-ring"
          aria-current={isCurrentTab || undefined}
          title={`${title}\n${context}\n${worktree.path}`}
          onClick={() => activate(session)}
        >
          {occupantAgent ? (
            <AgentIcon agent={occupantAgent} className="shrink-0" />
          ) : (
            <Icon className="size-3.5 shrink-0 text-muted-foreground" />
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate">{title}</span>
            {!group.project || group.project.workspaces.length > 1 ? (
              <span className="block truncate text-xs text-muted-foreground">{context}</span>
            ) : null}
          </span>
          {tab.isPinned && <Pin className="size-3 shrink-0 text-muted-foreground" />}
          {tab.color && (
            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: tab.color }} />
          )}
        </button>
        <Options label={t('sessions.options', 'Options for {{name}}', { name: title })}>
          <Reorder {...order} />
          {group.sessions.length > 1 && <DropdownMenuSeparator />}
          <DropdownMenuLabel>{t('sessions.move', 'Move to')}</DropdownMenuLabel>
          {destinations(DropdownMenuItem)}
        </Options>
      </div>
    </SessionContextMenu>
  )
}

export default function SessionsSidebar() {
  const projects = useSessionProjects()
  const t = useTranslate()
  const { layout, update } = useSessionLayout()
  const [draft, setDraft] = useState<Edit | null>(null)
  const groups = sessionGroups(projects, layout)
  function edit(value: Edit) {
    setDraft(value)
  }
  function save() {
    const name = draft?.name.trim()
    if (!name || !draft) {
      return
    }
    const id = draft.section ?? createNonSecureContextUuid()
    update((current) => {
      if (draft.section) {
        return {
          ...current,
          sections: current.sections.map((s) => (s.id === id ? { id, name } : s))
        }
      }
      const next = {
        ...current,
        sections: [{ id, name }, ...current.sections],
        order: { ...current.order, groups: [id, ...(current.order.groups ?? [])] }
      }
      return draft.session ? assignSession(next, draft.session, id) : next
    })
    setDraft(null)
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col px-2 text-worktree-sidebar-foreground">
      {draft ? (
        <form
          className="flex items-center gap-1 pb-2"
          onSubmit={(event) => {
            event.preventDefault()
            save()
          }}
        >
          <Input
            autoFocus
            placeholder={t('sessions.name', 'Section name')}
            aria-label={t('sessions.name', 'Section name')}
            className="h-7 min-w-0"
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === 'Escape') {
                event.stopPropagation()
                setDraft(null)
              }
            }}
          />
          <Button
            size="icon-xs"
            type="submit"
            disabled={!draft.name.trim()}
            aria-label={t('sessions.save', 'Save section')}
          >
            <Check />
          </Button>
          <Button
            size="icon-xs"
            type="button"
            variant="ghost"
            aria-label={t('sessions.cancel', 'Cancel')}
            onClick={() => setDraft(null)}
          >
            <X />
          </Button>
        </form>
      ) : (
        <Button
          size="sm"
          variant="ghost-muted"
          className="mb-1 justify-start"
          onClick={() => edit({ name: '' })}
        >
          <Plus />
          {t('sessions.new', 'New section')}
        </Button>
      )}
      <div className="worktree-sidebar-scrollbar min-h-0 flex-1 overflow-y-auto pb-2">
        {groups.map((group, i) => {
          const folded = layout.folded.includes(group.id)
          const Chevron = folded ? ChevronRight : ChevronDown
          const Icon = group.project ? FolderTree : Layers
          return (
            <section key={group.id} aria-label={group.name} className="mb-2">
              <div className="group/row flex items-center rounded-md pr-1 hover:bg-worktree-sidebar-accent">
                <button
                  aria-expanded={!folded}
                  className="flex min-w-0 flex-1 items-center gap-1.5 py-1.5 pl-1 text-left text-[13px] font-medium"
                  onClick={() =>
                    update((l) => ({
                      ...l,
                      folded: folded
                        ? l.folded.filter((id) => id !== group.id)
                        : [...l.folded, group.id]
                    }))
                  }
                >
                  <Chevron className="size-3 shrink-0 text-muted-foreground" />
                  {group.project?.repo ? (
                    <RepoMark repo={group.project.repo} size="md" />
                  ) : (
                    <Icon className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span className="truncate">{group.name}</span>
                  <span className="text-2xs text-muted-foreground">{group.sessions.length}</span>
                </button>
                {(!group.project || groups.length > 1) && (
                  <Options
                    label={t('sessions.options', 'Options for {{name}}', { name: group.name })}
                  >
                    <Reorder items={groups} index={i} list="groups" />
                    {!group.project && (
                      <>
                        {groups.length > 1 && <DropdownMenuSeparator />}
                        <DropdownMenuItem
                          onSelect={() => edit({ name: group.name, section: group.id })}
                        >
                          <Pencil />
                          {t('sessions.rename', 'Rename section')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onSelect={() => {
                            update((l) => removeSection(l, group.id))
                            toast.success(
                              t(
                                'sessions.removed',
                                'Section removed. Sessions stay in their projects.'
                              )
                            )
                          }}
                        >
                          <X />
                          {t('sessions.remove', 'Remove section')}
                        </DropdownMenuItem>
                      </>
                    )}
                  </Options>
                )}
                <NewSessionMenu group={group} projects={projects} />
              </div>
              {!folded &&
                group.sessions.map((session, index) => (
                  <SessionRow
                    key={session.id}
                    group={group}
                    session={session}
                    index={index}
                    edit={edit}
                  />
                ))}
              {!folded && !group.project && !group.sessions.length && (
                <p className="py-1 pl-6 text-xs text-muted-foreground">
                  {t('sessions.empty', 'Start a session or move one here from its menu.')}
                </p>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
