// Which folder header an agent goes under in the grouped list. No "herdr" imports: plain functions,
// so they can be tested outside the app.
//
// Herdr names a space after the git repo its first terminal is in, so an agent started in
// F:\repo\sub after a `cd` would sit under "repo". Here a header stands for one folder, and an
// agent goes under the header of the folder it runs in: its own space's, another space's, or a
// new header of its own (`dir-…`, no space behind it) right after its space.

const trim = (path) => String(path ?? "").replace(/(?<=[^\\/:])[\\/]+$/, "");

export const baseName = (path) => trim(path).split(/[\\/]/).filter(Boolean).at(-1) ?? "";

// One spelling per folder: Windows paths ignore case and slash direction.
export function folderKey(path, machine = null) {
  const p = trim(path);
  const same = /^[A-Za-z]:|^\\\\/.test(p) ? p.replace(/\//g, "\\").toLowerCase() : p;
  return `${machine ?? ""}|${same}`;
}

// The folder called `name` that holds (or is) one of these folders, else null.
export function folderNamed(name, folders) {
  const want = String(name ?? "").toLowerCase();
  if (!want) return null;
  for (const folder of folders) {
    let path = trim(folder);
    while (path) {
      if (baseName(path).toLowerCase() === want) return path;
      const cut = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
      const up = trim(path.slice(0, Math.max(cut, 0)));
      if (up === path) break;
      path = up;
    }
  }
  return null;
}

// What a space's header says and the folder it stands for. `fixed`: a name someone typed that no
// folder has ("Mail"); it groups by topic, so its agents stay under it wherever they run.
export function spaceHome(sp, panes, agentPanes, homeDir) {
  const order = new Map(sp.tabs.map((tab, i) => [tab.id, i]));
  const mine = panes.filter((p) => order.has(p.tab) && p.terminal && p.cwd).sort((a, b) => order.get(a.tab) - order.get(b.tab));
  const live = mine.map((p) => p.cwd);
  const name = sp.name || "~";
  const found = name === "~" && !sp.named ? (sp.machine ? sp.folder : homeDir) : folderNamed(name, [...live, sp.folder]);
  if (sp.named) return { label: name, folder: found ?? live[0] ?? sp.folder, fixed: !found };
  // Herdr's own name is true while a terminal is right in that folder (or none is open at all).
  const key = folderKey(found, sp.machine);
  if (!live.length || (found && live.some((cwd) => folderKey(cwd, sp.machine) === key))) return { label: name, folder: found ?? live[0] ?? sp.folder, fixed: false };
  const folder = (mine.find((p) => agentPanes.has(p.pane)) ?? mine[0]).cwd;
  return { label: baseName(folder) || folder, folder, fixed: false };
}

// Every header in order, with its agents: [{ id, space, label, folder, machine, members }].
export function folderGroups(spaces, agents, panes, homeDir) {
  const cwdOf = new Map(panes.map((p) => [p.pane, p.cwd]));
  const agentPanes = new Set(agents.map((a) => a.pane));
  const groups = spaces.map((sp) => ({ id: `sp-${sp.id}`, space: sp, machine: sp.machine ?? null, members: [], ...spaceHome(sp, panes, agentPanes, homeDir) }));
  const bySpace = new Map(groups.map((g) => [g.space.id, g]));
  const byFolder = new Map();
  for (const g of groups) {
    const key = folderKey(g.folder, g.machine);
    if (!g.fixed && g.folder && !byFolder.has(key)) byFolder.set(key, g);
  }
  for (const a of agents) {
    const own = bySpace.get(a.space);
    const cwd = cwdOf.get(a.pane);
    if (!own) {
      // A space the list doesn't know (yet).
      const id = `sp-${a.space}`;
      let g = groups.find((x) => x.id === id);
      if (!g) groups.push(g = { id, space: null, label: a.space_name || "", folder: cwd ?? "", machine: null, members: [] });
      g.members.push(a);
      continue;
    }
    const key = folderKey(cwd, own.machine);
    if (!cwd || own.fixed || folderKey(own.folder, own.machine) === key) {
      own.members.push(a);
      continue;
    }
    let g = byFolder.get(key);
    if (!g) {
      g = { id: `dir-${key}`, space: null, label: baseName(cwd) || cwd, folder: cwd, machine: own.machine, members: [], after: own.id };
      byFolder.set(key, g);
      let at = groups.indexOf(own) + 1;
      while (groups[at]?.after === own.id) at++;
      groups.splice(at, 0, g);
    }
    g.members.push(a);
  }
  return groups;
}
