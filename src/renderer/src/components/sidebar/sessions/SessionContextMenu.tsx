import { Suspense, useEffect } from 'react'
import { useBotForChatTab } from '@/components/bots/bot-workspace'
import { TabRenameInput } from '@/components/tab-bar/strip/TabRenameInput'
import { LazySortableTabContextMenu } from '@/components/tab-bar/terminal-tabs/sortable-tab-lazy-surfaces'
import { useSortableTabContextMenu } from '@/components/tab-bar/terminal-tabs/use-sortable-tab-context-menu'
import { useSortableTabRename } from '@/components/tab-bar/terminal-tabs/use-sortable-tab-rename'
import { useTabGroupTabCloseCommands } from '@/components/tab-group/workspace-model/useTabGroupTabCloseCommands'
import { useTabGroupCloseScopeCommands } from '@/components/tab-group/workspace-model/useTabGroupCloseScopeCommands'
import { ContextMenu, ContextMenuTrigger } from '@/components/ui/context-menu'
import { useTranslate } from '@/i18n/use-translate'
import { useBotHomeRuleApplies } from '@/lib/bot-host-status'
import { CLOSE_ALL_CONTEXT_MENUS_EVENT } from '@/lib/overlay-interaction/close-all-context-menus'
import { isImeCompositionKeyDown } from '@/lib/text-input/ime/ime-composition-keyboard-event'
import { hostlessChatsAreLocal } from '@/lib/workspace/ownership/recorded-workspace-owner'
import { useAppStore } from '@/store'
import { isBotHomeTab, isBotSideChatTab } from '../../../../../shared/bots/bot-home-tab'
import type { Session } from './use-session-projects'

type SessionMenuProps = {
  session: Session
  onActivate: () => void
  actions: React.ReactNode
}

function visibleTabId({ tab }: Session) {
  return tab.contentType === 'agent-session' ? tab.id : tab.entityId
}

export function SessionContextMenu({
  children,
  ...props
}: SessionMenuProps & { children: React.ReactElement }) {
  const t = useTranslate()
  const menu = useSortableTabContextMenu()
  const { session } = props
  const {
    isEditing,
    setRenameInputElement,
    renameValue,
    setRenameValue,
    commitRename,
    cancelRename,
    handleRenameOpen
  } = useSortableTabRename({
    tabId: visibleTabId(session),
    title: session.title,
    customTitle: session.tab.customLabel,
    onSetCustomTitle: useAppStore((s) => s.setTabCustomTitle),
    listenForRequests: false
  })

  if (isEditing) {
    return (
      <div className="flex items-center py-1 pl-6">
        <TabRenameInput
          ref={setRenameInputElement}
          value={renameValue}
          aria-label={t('auto.components.tab.bar.SortableTab.ab19f603eb', 'Rename tab {{value0}}', {
            value0: session.title
          })}
          onChange={(event) => setRenameValue(event.target.value)}
          onBlur={commitRename}
          onKeyDown={(event) => {
            if (isImeCompositionKeyDown(event)) {
              return
            }
            if (event.key === 'Enter' || event.key === 'Escape') {
              event.preventDefault()
              event.stopPropagation()
              if (event.key === 'Enter') {
                commitRename()
              } else {
                cancelRename()
              }
            }
          }}
        />
      </div>
    )
  }
  return (
    <ContextMenu open={menu.open} onOpenChange={menu.onOpenChange}>
      <ContextMenuTrigger
        asChild
        onContextMenu={() => window.dispatchEvent(new Event(CLOSE_ALL_CONTEXT_MENUS_EVENT))}
      >
        {children}
      </ContextMenuTrigger>
      {menu.open && (
        <Suspense fallback={null}>
          <SessionMenuContent {...props} menu={menu} onRenameOpen={handleRenameOpen} />
        </Suspense>
      )}
    </ContextMenu>
  )
}

// Resolve tab actions only for the open menu. A section never changes a tab's close scope.
function SessionMenuContent({
  session,
  menu,
  onActivate,
  actions,
  onRenameOpen
}: SessionMenuProps & {
  menu: ReturnType<typeof useSortableTabContextMenu>
  onRenameOpen: () => void
}) {
  const { tab } = session
  const { worktreeId, groupId } = tab
  const chat = tab.contentType === 'agent-session'
  const bot = useBotForChatTab(worktreeId, chat ? tab.executionHostId : undefined)
  const homeRule = useBotHomeRuleApplies(bot)
  const ruledSideChat = useAppStore(
    (s) => homeRule && chat && isBotSideChatTab(tab, bot, hostlessChatsAreLocal(s, worktreeId))
  )
  const close = useTabGroupTabCloseCommands({ worktreeId })
  const { closeOthers, closeGroup } = useTabGroupCloseScopeCommands({
    worktreeId,
    groupId,
    ...close
  })
  const tabCount = useAppStore(
    (s) =>
      1 +
      (s.unifiedTabsByWorktree[worktreeId]?.filter(
        (other) => other.groupId === groupId && other.id !== tab.id && !other.isPinned
      ).length ?? 0)
  )
  const split = useAppStore((s) => (s.groupsByWorktree[worktreeId]?.length ?? 0) > 1)
  const { onOpenChange } = menu
  useEffect(() => {
    const dismiss = () => onOpenChange(false)
    window.addEventListener(CLOSE_ALL_CONTEXT_MENUS_EVENT, dismiss)
    return () => window.removeEventListener(CLOSE_ALL_CONTEXT_MENUS_EVENT, dismiss)
  }, [onOpenChange])

  return (
    <LazySortableTabContextMenu
      tab={{ id: visibleTabId(session), worktreeId, color: tab.color }}
      unifiedTabId={tab.id}
      groupId={groupId}
      isActive={session.isCurrentTab}
      open={menu.open}
      sessionSwitchOpening={menu.openingId}
      onSessionSwitchComplete={menu.onComplete}
      tabCount={tabCount}
      isPinned={tab.isPinned === true}
      closable={!chat || !isBotHomeTab(tab, bot)}
      canPin={!ruledSideChat}
      canContinueInTerminal={!chat || bot === null}
      onActivate={onActivate}
      onClose={() => close.closeItem(tab.id)}
      onCloseOthers={() => closeOthers(tab.id)}
      onCloseSplitPane={split ? closeGroup : undefined}
      onRenameOpen={onRenameOpen}
      onSetTabColor={useAppStore((s) => s.setTabColor)}
      onTogglePin={() => {
        const state = useAppStore.getState()
        if (tab.isPinned) {
          state.unpinTab(tab.id)
        } else {
          state.pinTab(tab.id)
        }
      }}
      canToggleViewMode={!chat}
      isChatView={tab.viewMode === 'chat'}
      onToggleViewMode={() => useAppStore.getState().toggleTabViewMode(tab.id)}
      canSplitTerminal={!chat && session.isCurrentWorktree}
      nativeChat={chat ? { sessionId: tab.entityId, agent: tab.agentSessionAgent } : undefined}
    >
      {actions}
    </LazySortableTabContextMenu>
  )
}
