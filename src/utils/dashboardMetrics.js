export const ATTENDANCE_TITHE_GROUPS = [
  'Male Adult',
  'Female Adult',
  'Male Youth',
  'Female Youth',
  'Male Highschool',
  'Female Highschool',
];

export function isIncludedInAttendanceOrTithe(member) {
  const group = (member?.group_name || '').trim();
  if (
    group.toLowerCase().includes('elementary') ||
    group.toLowerCase().includes('preschool')
  ) {
    return false;
  }
  return ATTENDANCE_TITHE_GROUPS.includes(group);
}

export function groupMembersByGroupUnitTitle(members, metaById = {}) {
  const tree = {};

  for (const member of members || []) {
    const groupName = member?.group_name || 'Ungrouped';
    const unitName = member?.unit_name || member?.unit || 'No Unit';
    const titleName = member?.title || 'No Title';

    if (!tree[groupName]) tree[groupName] = {};
    if (!tree[groupName][unitName]) tree[groupName][unitName] = {};
    if (!tree[groupName][unitName][titleName]) tree[groupName][unitName][titleName] = [];

    tree[groupName][unitName][titleName].push({
      ...member,
      meta: metaById[member.id] || null,
    });
  }

  return Object.entries(tree)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([groupName, unitsObj]) => ({
      groupName,
      units: Object.entries(unitsObj)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([unitName, titlesObj]) => ({
          unitName,
          titles: Object.entries(titlesObj)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([titleName, list]) => ({
              titleName,
              members: [...list].sort((x, y) =>
                (x.full_name || x.name || '').localeCompare(y.full_name || y.name || '')
              ),
            })),
        })),
    }));
}