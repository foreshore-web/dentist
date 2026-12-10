import type { TeamMember } from '@/types/database'

/**
 * The sections of the Team page, in the order they appear. To add or rename a
 * section, edit this list: `value` is what the database stores, `label` is shown.
 */
export const TEAM_SECTIONS = [
  { value: 'dentists', label: 'Dentists' },
  { value: 'hygienists', label: 'Hygienists' },
  { value: 'assistants', label: 'Dental Assistants' },
  { value: 'administration', label: 'Administration' },
] as const

/** Heading for members with no section (or one no longer in the list). */
export const OTHER_SECTION_LABEL = 'Our team'

export interface TeamGroup {
  key: string
  label: string
  members: TeamMember[]
}

/** Splits members into sections in TEAM_SECTIONS order, keeping their order inside each. Empty sections are left out. */
export function groupBySection(members: TeamMember[]): TeamGroup[] {
  const known = new Set<string>(TEAM_SECTIONS.map((s) => s.value))
  const groups: TeamGroup[] = TEAM_SECTIONS.map((s) => ({
    key: s.value,
    label: s.label,
    members: members.filter((m) => m.section === s.value),
  }))
  groups.push({ key: 'other', label: OTHER_SECTION_LABEL, members: members.filter((m) => !m.section || !known.has(m.section)) })
  return groups.filter((g) => g.members.length)
}
