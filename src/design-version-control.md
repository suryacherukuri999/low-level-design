title: Design a version control system
sum: A commit is a photo of all files that never changes. A branch is only a small note that sticks on one photo. Then history, going back and joining the work of two people are easy.
words: version control system git repository commit branch checkout switch history log rollback revert reset snapshot working copy staging merge three way merge conflict common ancestor parent pointer memento prototype immutable hash compare and set optimistic lock low level design
code: git git
---
You use a program like Git every day. Now you design a small one. It looks like a hard question, but two short sentences carry everything: **a commit is a photo of all files, and it never changes**, and **a branch is only a name that points to one commit**.

> ex: Photos of a room|You change your room again and again. After each change you take a photo of the whole room and write on its back which photo came before. On the newest one sticks a yellow note: "main". You want to try a wild idea? Stick a second note on the same photo and go on from there. Nothing is copied, and every old room can be built again from its photo.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} What do we save at a commit? | "All files, as they are now." | a full snapshot
{good} One file at a time? | "No, always all changes together." | no staging area
{hot} What does "go back to version 2" do? | "The old files come back, but nothing is lost." | a **new** commit with the old files
{hot} May two people work at once? | "Yes, each with their own files." | what is shared, what is mine?
{hot} And if both changed the same file? | "Then say so. Do not choose by yourself." | compare three versions
{warm} Rights, servers, parts of a file? | "Not now." | leave out
::

## Name
::flow Five commits, two notes
1:db@0,1 | 2:db@1,1 | 4:db@2,1 | 5:db@3,1
3:db@2,0 | summer:hl@3,0 | main:hl@3,2
2 > 1
4 > 2
5 > 4
3 > 2
summer > 3
main > 5
::

A commit is **immutable** (it never changes) and points to the one **before** it, its **parent**. So the history is a walk along these arrows. A new branch is one new note. It costs nothing, however many files there are.

::cells What is in the photos?
row commit: 1, 2, 3 (summer)
row menu.txt: soup, soup and bread:new, ice cream:new
row shop/hours.txt: 9 to 5, the same text:dim, the same text:dim
note: Unchanged files are not copied. All three photos point to the same text in memory.
::

A path like `shop/hours.txt` already contains the folder, so one map from path to text is enough. If you need real folders, take the tree from the [File system](design-file-system.html).

## Draw
::uml The classes
Repository:hl@0,0 | - branches: Map of name to Commit | + tip(branch): Commit | + branch(name, commit) | + commit(branch, base, ...): Commit
Workspace:new@0,1.8 | - files: Map of path to text | - branch, base | + write(path, text), read(path) | + commit(message), history() | + newBranch(name), switchTo(name) | + rollback(id), update()
Commit:ok@1.6,0.9 | + id, message | + parent: Commit or empty | + files: Map, never changes
Repository --> 1..* Commit: newest
Workspace --> 1 Commit: base
Commit --> 0..1 Commit: parent
Workspace --> 1 Repository
::

The `Repository` is shared by all. `tip` gives the newest commit of a branch. A `Workspace` belongs to one person: the files you edit. It remembers its **base**, the commit from which its files came. This is a [Memento](memento.html): a commit is a saved state.

## Write
```java
import java.util.*;

final class Commit {
    final int id;
    final Commit parent;                                // empty only for the first one
    final String message;
    final Map<String, String> files;                    // path to text

    Commit(int id, Commit parent, String message, Map<String, String> files) {
        this.id = id; this.parent = parent; this.message = message;
        this.files = Map.copyOf(files);                 // nobody can change it later
    }
}

class Repository {                                      // shared by all
    private final Map<String, Commit> branches = new HashMap<>();
    private int lastId = 0;

    Repository() { branches.put("main", new Commit(0, null, "empty", Map.of())); }

    synchronized Commit tip(String branch) {
        Commit c = branches.get(branch);
        if (c == null) throw new IllegalArgumentException("no branch " + branch);
        return c;
    }
    synchronized void branch(String name, Commit at) {
        if (branches.putIfAbsent(name, at) != null)
            throw new IllegalArgumentException(name + " exists already");
    }
    synchronized Commit commit(String branch, Commit base, String message,
                               Map<String, String> files) {
        if (tip(branch) != base)                        // the note has moved
            throw new IllegalStateException("somebody was faster, update first");
        Commit c = new Commit(++lastId, base, message, files);
        branches.put(branch, c);
        return c;
    }
}

class Workspace {                                       // belongs to one person
    private final Repository repo;
    private Map<String, String> files;
    private String branch = "main";
    private Commit base;                                // my files came from here

    Workspace(Repository repo) {
        this.repo = repo;
        base = repo.tip(branch);
        files = new HashMap<>(base.files);
    }

    void write(String path, String text) { files.put(path, text); }
    String read(String path) { return files.get(path); }

    void commit(String message) { base = repo.commit(branch, base, message, files); }
    void newBranch(String name) { repo.branch(name, base); branch = name; }
    void switchTo(String name) {
        if (!files.equals(base.files))
            throw new IllegalStateException("commit your changes first");
        base = repo.tip(name);
        files = new HashMap<>(base.files);
        branch = name;
    }
    List<Commit> history() {                            // newest first
        List<Commit> all = new ArrayList<>();
        for (Commit c = base; c.parent != null; c = c.parent) all.add(c);
        return all;
    }
    void rollback(int id) {                             // old files, new commit
        for (Commit c : history())
            if (c.id == id) {
                files = new HashMap<>(c.files);
                commit("back to " + id);
                return;
            }
        throw new IllegalArgumentException("no commit " + id);
    }
    void update() {                                     // bring in what others did
        Commit theirs = repo.tip(branch);
        Set<String> paths = new TreeSet<>(files.keySet());
        paths.addAll(theirs.files.keySet());
        Map<String, String> joined = new HashMap<>();
        for (String path : paths) {
            String old = base.files.get(path);
            String mine = files.get(path), other = theirs.files.get(path);
            boolean both = !Objects.equals(mine, old) && !Objects.equals(other, old);
            if (both && !Objects.equals(mine, other))
                throw new IllegalStateException("conflict in " + path);
            String text = Objects.equals(mine, old) ? other : mine;
            if (text != null) joined.put(path, text);
        }
        files = joined;
        base = theirs;
    }
}
```
```python
from collections.abc import Mapping
from dataclasses import dataclass
from threading import Lock
from types import MappingProxyType

@dataclass(frozen=True, eq=False)
class Commit:
    id: int
    parent: "Commit | None"                         # empty only for the first one
    message: str
    files: Mapping[str, str]                        # path to text

class Repository:                                   # shared by all
    def __init__(self) -> None:
        self._branches = {"main": Commit(0, None, "empty", {})}
        self._last_id = 0
        self._lock = Lock()

    def tip(self, branch: str) -> Commit:
        with self._lock:
            if branch not in self._branches:
                raise ValueError(f"no branch {branch}")
            return self._branches[branch]

    def branch(self, name: str, at: Commit) -> None:
        with self._lock:
            if name in self._branches:
                raise ValueError(f"{name} exists already")
            self._branches[name] = at

    def commit(self, branch: str, base: Commit, message: str,
               files: dict[str, str]) -> Commit:
        with self._lock:
            if self._branches[branch] is not base:      # the note has moved
                raise ValueError("somebody was faster, update first")
            self._last_id += 1
            photo = MappingProxyType(dict(files))       # nobody can change it later
            c = Commit(self._last_id, base, message, photo)
            self._branches[branch] = c
            return c

class Workspace:                                    # belongs to one person
    def __init__(self, repo: Repository) -> None:
        self._repo = repo
        self._branch = "main"
        self._base = repo.tip("main")               # my files came from here
        self._files = dict(self._base.files)

    def write(self, path: str, text: str) -> None:
        self._files[path] = text

    def read(self, path: str) -> str | None:
        return self._files.get(path)

    def commit(self, message: str) -> None:
        self._base = self._repo.commit(self._branch, self._base, message, self._files)

    def new_branch(self, name: str) -> None:
        self._repo.branch(name, self._base)
        self._branch = name

    def switch_to(self, name: str) -> None:
        if self._files != dict(self._base.files):
            raise ValueError("commit your changes first")
        self._base = self._repo.tip(name)
        self._files = dict(self._base.files)
        self._branch = name

    def history(self) -> list[Commit]:              # newest first
        found = []
        c = self._base
        while c.parent is not None:
            found.append(c)
            c = c.parent
        return found

    def rollback(self, id: int) -> None:            # old files, new commit
        for c in self.history():
            if c.id == id:
                self._files = dict(c.files)
                self.commit(f"back to {id}")
                return
        raise ValueError(f"no commit {id}")

    def update(self) -> None:                       # bring in what others did
        theirs = self._repo.tip(self._branch)
        joined = {}
        for path in sorted(self._files.keys() | theirs.files.keys()):
            old = self._base.files.get(path)
            mine, other = self._files.get(path), theirs.files.get(path)
            if mine != old and other != old and mine != other:
                raise ValueError(f"conflict in {path}")
            text = other if mine == old else mine
            if text is not None:
                joined[path] = text
        self._files = joined
        self._base = theirs
```

The demo: Anna works on two branches, and Ben is one commit too late.

```java
class Demo {
    static void print(String title, Workspace w) {
        List<String> lines = new ArrayList<>();
        for (Commit c : w.history()) lines.add(c.id + " " + c.message);
        System.out.println(title + ": " + String.join(", ", lines));
    }
    static void attempt(String who, Runnable step) {
        try { step.run(); System.out.println(who + ": done"); }
        catch (IllegalStateException e) { System.out.println(who + ": " + e.getMessage()); }
    }
    public static void main(String[] args) {
        Repository repo = new Repository();
        Workspace anna = new Workspace(repo);
        anna.write("menu.txt", "soup");
        anna.write("shop/hours.txt", "9 to 5");
        anna.commit("first menu");
        anna.write("menu.txt", "soup and bread");
        anna.commit("add bread");
        Workspace ben = new Workspace(repo);            // Ben starts from commit 2

        anna.newBranch("summer");
        anna.write("menu.txt", "ice cream");
        anna.commit("ice cream");
        print("summer", anna);
        anna.switchTo("main");
        System.out.println("menu on main: " + anna.read("menu.txt"));
        anna.write("menu.txt", "soup and cake");
        anna.commit("add cake");

        ben.write("shop/hours.txt", "9 to 6");
        attempt("Ben commits", () -> ben.commit("open longer"));
        attempt("Ben updates", ben::update);
        attempt("Ben commits", () -> ben.commit("open longer"));
        ben.rollback(2);
        print("main", ben);
        System.out.println(ben.read("menu.txt") + ", " + ben.read("shop/hours.txt"));

        anna.write("menu.txt", "only cake");            // Anna still has commit 4
        attempt("Anna updates", anna::update);
    }
}
```
```python
from collections.abc import Callable

def show(title: str, w: Workspace) -> None:
    print(f"{title}: " + ", ".join(f"{c.id} {c.message}" for c in w.history()))

def attempt(who: str, step: Callable[[], None]) -> None:
    try:
        step()
        print(f"{who}: done")
    except ValueError as e:
        print(f"{who}: {e}")

repo = Repository()
anna = Workspace(repo)
anna.write("menu.txt", "soup")
anna.write("shop/hours.txt", "9 to 5")
anna.commit("first menu")
anna.write("menu.txt", "soup and bread")
anna.commit("add bread")
ben = Workspace(repo)                               # Ben starts from commit 2

anna.new_branch("summer")
anna.write("menu.txt", "ice cream")
anna.commit("ice cream")
show("summer", anna)
anna.switch_to("main")
print(f"menu on main: {anna.read('menu.txt')}")
anna.write("menu.txt", "soup and cake")
anna.commit("add cake")

ben.write("shop/hours.txt", "9 to 6")
attempt("Ben commits", lambda: ben.commit("open longer"))
attempt("Ben updates", ben.update)
attempt("Ben commits", lambda: ben.commit("open longer"))
ben.rollback(2)
show("main", ben)
print(f"{ben.read('menu.txt')}, {ben.read('shop/hours.txt')}")

anna.write("menu.txt", "only cake")                 # Anna still has commit 4
attempt("Anna updates", anna.update)
```
```text
summer: 3 ice cream, 2 add bread, 1 first menu
menu on main: soup and bread
Ben commits: somebody was faster, update first
Ben updates: done
Ben commits: done
main: 6 back to 2, 5 open longer, 4 add cake, 2 add bread, 1 first menu
soup and bread, 9 to 5
Anna updates: conflict in menu.txt
```

::cells Going back adds a commit
row on main: 1, 2, 4, 5, 6
row menu.txt: soup, soup and bread:hot, soup and cake, soup and cake, soup and bread:hot
row hours.txt: 9 to 5, 9 to 5:hot, 9 to 5, 9 to 6, 9 to 5:hot
note: Commit 6 has the same files as commit 2. Commits 4 and 5 stay in the history.
::

## Two people at once
Anna and Ben both started from commit 2. If the second commit simply moved the note, the first one would be lost: no branch would lead to it any more.

::useq Only the first one may move the note
Anna:actor | Ben:actor | r: Repository
2: main sticks on 2
0>2: commit(main, base 2, ...)
2-->0: 4
2: main sticks on 4
1>2: commit(main, base 2, ...)
2-->1: somebody was faster
1>1: update()
1>2: commit(main, base 4, ...)
2-->1: 5
::

The check "does the note still stick on my base?" and the move are in **one lock**. While people work, nothing is locked. This is an **optimistic lock**: most of the time nobody disturbs you, and if somebody does, you notice it at the commit.

::stack Which text wins at update()?
cols: compared with the base | result
{good} only I changed the file | mine
{good} only the others changed it | theirs
{good} we all made the same change | this text
{hot} we changed it in different ways | conflict, a person must decide
::

Because it looks at base, mine and theirs, this is called a **three-way merge**.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Join summer into main | the same comparison. The base is the newest commit that both have (**common ancestor**), and the new commit gets **two** parents
{good} Show what changed in a commit | compare its map with the map of its parent
{warm} Two people change different lines | compare line by line instead of file by file
{warm} Millions of files | the tree of folders: an unchanged folder is shared as a whole
{warm} Ids without a common counter | the id is a **hash** of the content, like in Git. The same content always gets the same id
::

## How to say it
> "A commit is an immutable snapshot: a map from path to text, plus its parent. A branch is a name that points to a commit, so a new branch costs nothing. History is a walk along the parents. Going back makes a new commit with the old files, so nothing is lost. A commit moves the branch only if it still points to my base. If not, I update with a three-way merge and report conflicts."

## The official words
| They say | It means |
| **HEAD** | The place where you are now: branch and commit |
| **Checkout** | Loading the files of another branch or commit |
| **Working copy** | The files that you edit now, here the workspace |
| **Revert** | A new commit that takes an old change back |
| **DAG (directed acyclic graph)** | The shape of the history: arrows, but never a circle |

!! A commit never changes. It holds all files and points to its parent.
!! A branch is a name that points to one commit. A commit moves it forward.
!! Move the branch only if it still points to your base. Otherwise update first.

?? Why is a new branch so cheap?
It is one more name that points to a commit that exists already. No file is copied.
?? Why does going back make a new commit?
Others may already work with the newer commits. This way nothing disappears, and you can even undo the going back.
?? Why does a snapshot of all files need little memory?
Unchanged texts are shared. Only the list of paths is copied. This is safe because a text never changes.
?? What would go wrong without the check of the base?
Two people start from the same commit. The second one moves the branch, and the commit of the first one is no longer in the history.
?? Why does update() need the base and not only the two texts?
If the texts differ, the base shows who changed the file. Only when both changed it, there is a conflict.
