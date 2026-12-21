import { translate } from '@/i18n/i18n'
import { z } from 'zod'
import { create } from 'zustand'
import { toast } from 'sonner'
import type { Project, Session } from './use-session-projects'

const key = 'orca.session-sections.v1'
const schema = z.object({
  sections: z.array(z.object({ id: z.string(), name: z.string() })),
  assignments: z.record(z.string(), z.string()),
  order: z.record(z.string(), z.array(z.string())),
  folded: z.array(z.string())
})
type Layout = z.infer<typeof schema>
type LayoutStore = { layout: Layout; update: (edit: (layout: Layout) => Layout) => void }

function readLayout(): Layout {
  try {
    const saved = localStorage.getItem(key)
    if (saved) {
      return schema.parse(JSON.parse(saved))
    }
  } catch {
    toast.error(translate('sessions.readError', 'Could not read the saved session layout'))
  }
  return { sections: [], assignments: {}, order: {}, folded: [] }
}

export const useSessionLayout = create<LayoutStore>((set, get) => ({
  layout: readLayout(),
  update(edit) {
    const layout = edit(get().layout)
    try {
      localStorage.setItem(key, JSON.stringify(layout))
    } catch {
      toast.error(translate('sessions.writeError', 'Session layout could not be saved'))
    }
    set({ layout })
  }
}))

export function assignSession(layout: Layout, id: string, section?: string): Layout {
  const assignments = { ...layout.assignments }
  delete assignments[id]
  if (section && layout.sections.some((s) => s.id === section)) {
    assignments[id] = section
  }
  return { ...layout, assignments, folded: layout.folded.filter((key) => key !== section) }
}

export function removeSection(layout: Layout, id: string): Layout {
  const order = { ...layout.order, groups: (layout.order.groups ?? []).filter((key) => key !== id) }
  delete order[id]
  return {
    order,
    sections: layout.sections.filter((s) => s.id !== id),
    assignments: Object.fromEntries(
      Object.entries(layout.assignments).filter(([, owner]) => owner !== id)
    ),
    folded: layout.folded.filter((key) => key !== id)
  }
}

function ordered<T extends { id: string }>(items: T[], order: string[] = []): T[] {
  const rank = new Map(order.map((id, i) => [id, i]))
  return items.sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity))
}

export type Group = { id: string; name: string; project?: Project; sessions: Session[] }

export function sessionGroups(projects: Project[], layout: Layout): Group[] {
  const groups = new Map<string, Group>()
  for (const section of layout.sections) {
    groups.set(section.id, { ...section, sessions: [] })
  }
  for (const project of projects) {
    const group: Group = { id: project.id, name: project.name, project, sessions: [] }
    for (const session of project.sessions) {
      const owner = groups.get(layout.assignments[session.id]) ?? group
      owner.sessions.push(session)
    }
    groups.set(group.id, group)
  }
  for (const group of groups.values()) {
    group.sessions.sort((a, b) => b.tab.createdAt - a.tab.createdAt)
    ordered(group.sessions, layout.order[group.id])
  }
  return ordered([...groups.values()], layout.order.groups)
}

export function move(
  layout: Layout,
  list: string,
  ids: string[],
  index: number,
  delta: number
): Layout {
  const order = [...ids]
  const target = index + delta
  if (!order[index] || !order[target]) {
    return layout
  }
  order.splice(target, 0, ...order.splice(index, 1))
  return { ...layout, order: { ...layout.order, [list]: order } }
}
