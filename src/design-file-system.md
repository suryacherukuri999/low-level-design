title: Design a file system in memory
sum: Folders in folders, paths that start at the top or right here, a small shell with commands, and a search whose conditions can be combined.
words: in memory file system unix directory folder file path absolute relative root shell command mkdir cd ls cat touch pwd echo find composite command pattern specification predicate tree recursion read write lock low level design
code: files files files
---
Files, folders, folders in folders. You use this every day, so the interviewer does not need to explain it. That is the danger: you start to write at once. Two ideas carry the design. A folder and a file are **both things with a name and a size**. And a path is a **walk**, step by step.

> ex: Two ways to say where you live|"Austria, Graz, Main Street 5" works from everywhere in the world. "Two doors further on the left" is shorter, but it works only from the place where you stand now. Paths are the same. One kind starts at the top, the other starts here.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} Which commands? | "mkdir, touch, cd, pwd, ls, cat, echo. More will come." | commands as objects in a map
{hot} How deep can folders go? | "As deep as you like." | a tree
{hot} Which paths? | "/home/anna, but also ../ben." | a walk with a starting point
{good} What is in a file? | "Text." | one string
{good} Can we search? | "By name and by size, also both together." | conditions that can be combined
{hot} And errors? | "Clear words, the shell must go on." | exceptions, caught in one place
{warm} Rights, links, saving to disk? | "Not now." | leave out
::

::tree The example for this page
/
  home
    anna
      notes.txt 18
      plan.pdf 8
    ben
      list.txt 4
  tmp
::

## Draw
::uml The classes
abstract Node:hl@1,0 | + name | + parent: Folder or empty | + size(): int | + path(): String
TextFile@0.2,1.5 | + text: String | + size(): int
Folder:ok@1.8,1.5 | - children: Map of name to Node | + add(node) | + child(name): Node | + size(): int
FileSystem:new@0.2,3 | - root, here: Folder | + at(path): Node | + add(path, kind) | + search(path, wanted): List
Shell@1.5,3 | - commands: Map | + run(line): String
interface Command@2.5,3 | + run(words): String
TextFile --|> Node
Folder --|> Node
Folder *--> 0..* Node
FileSystem *--> 1 Folder: root
Shell --> 1 FileSystem
Shell *--> 0..* Command
::

`Node`, `TextFile` and `Folder` are a [Composite](composite.html). The size of a file is the length of its text. The size of a folder is the sum of the sizes of its children. Whoever asks does not need to know which of the two it is.

::cells From /home/anna to ../ben/list.txt
row part of the path: start, ..:new, ben:new, list.txt:new
row you stand in: /home/anna, /home, /home/ben, /home/ben/list.txt:ok
note: Two dots mean "one up". A path that begins with / starts at the top instead of here.
::

## Write: the tree
```java
import java.util.*;
import java.util.concurrent.*;
import java.util.function.*;
import java.util.stream.Collectors;

abstract class Node {
    final String name;
    Folder parent;                                      // empty only for the root
    Node(String name) { this.name = name; }

    abstract int size();
    String path() {
        if (parent == null) return "/";
        return (parent.parent == null ? "" : parent.path()) + "/" + name;
    }
}
class TextFile extends Node {
    volatile String text = "";
    TextFile(String name) { super(name); }
    int size() { return text.length(); }
}
class Folder extends Node {
    private final Map<String, Node> children = new TreeMap<>();     // sorted by name
    Folder(String name) { super(name); }

    int size() { return children().stream().mapToInt(Node::size).sum(); }

    synchronized List<Node> children() { return List.copyOf(children.values()); }
    synchronized Node child(String name) {
        Node n = children.get(name);
        if (n == null) throw new IllegalArgumentException("not found: " + name);
        return n;
    }
    synchronized void add(Node n) {
        if (children.putIfAbsent(n.name, n) != null)
            throw new IllegalArgumentException("exists already: " + n.name);
        n.parent = this;
    }
}

class FileSystem {
    private final Folder root = new Folder("");
    private Folder here = root;

    Folder here() { return here; }
    void goTo(String path) { here = folder(at(path)); }

    Node at(String path) {                              // the walk
        Node n = path.startsWith("/") ? root : here;
        for (String part : path.split("/")) {
            if (part.isEmpty() || part.equals(".")) continue;
            if (part.equals("..")) n = n.parent == null ? n : n.parent;
            else n = folder(n).child(part);
        }
        return n;
    }
    Node add(String path, Function<String, Node> kind) {
        int cut = path.lastIndexOf('/') + 1;            // before it: the folder
        Node n = kind.apply(path.substring(cut));
        folder(at(path.substring(0, cut))).add(n);
        return n;
    }
    List<Node> search(String path, Predicate<Node> wanted) {
        List<Node> found = new ArrayList<>();
        walk(at(path), n -> { if (wanted.test(n)) found.add(n); });
        return found;
    }
    private void walk(Node n, Consumer<Node> visit) {
        visit.accept(n);
        if (n instanceof Folder f) for (Node child : f.children()) walk(child, visit);
    }
    static Folder folder(Node n) {
        if (n instanceof Folder f) return f;
        throw new IllegalArgumentException("not a folder: " + n.name);
    }
}
```
```python
from abc import ABC, abstractmethod
from collections.abc import Callable, Iterator
from concurrent.futures import ThreadPoolExecutor
from threading import RLock

class Node(ABC):
    def __init__(self, name: str) -> None:
        self.name = name
        self.parent: "Folder | None" = None         # empty only for the root

    @abstractmethod
    def size(self) -> int: ...

    def path(self) -> str:
        if self.parent is None:
            return "/"
        return self.parent.path().rstrip("/") + "/" + self.name

class TextFile(Node):
    def __init__(self, name: str) -> None:
        super().__init__(name)
        self.text = ""

    def size(self) -> int:
        return len(self.text)

class Folder(Node):
    def __init__(self, name: str) -> None:
        super().__init__(name)
        self._children: dict[str, Node] = {}
        self._lock = RLock()

    def size(self) -> int:
        return sum(n.size() for n in self.children())

    def children(self) -> list[Node]:               # sorted by name
        with self._lock:
            return sorted(self._children.values(), key=lambda n: n.name)

    def child(self, name: str) -> Node:
        with self._lock:
            if name not in self._children:
                raise ValueError(f"not found: {name}")
            return self._children[name]

    def add(self, n: Node) -> None:
        with self._lock:
            if n.name in self._children:
                raise ValueError(f"exists already: {n.name}")
            self._children[n.name] = n
            n.parent = self

class FileSystem:
    def __init__(self) -> None:
        self._root = Folder("")
        self.here = self._root

    def go_to(self, path: str) -> None:
        self.here = self.folder(self.at(path))

    def at(self, path: str) -> Node:                # the walk
        n: Node = self._root if path.startswith("/") else self.here
        for part in path.split("/"):
            if part in ("", "."):
                continue
            n = (n.parent or n) if part == ".." else self.folder(n).child(part)
        return n

    def add(self, path: str, kind: Callable[[str], Node]) -> Node:
        cut = path.rfind("/") + 1                   # before it: the folder
        n = kind(path[cut:])
        self.folder(self.at(path[:cut])).add(n)
        return n

    def search(self, path: str, wanted: Callable[[Node], bool]) -> list[Node]:
        return [n for n in self._walk(self.at(path)) if wanted(n)]

    def _walk(self, n: Node) -> Iterator[Node]:
        yield n
        if isinstance(n, Folder):
            for child in n.children():
                yield from self._walk(child)

    @staticmethod
    def folder(n: Node) -> Folder:
        if isinstance(n, Folder):
            return n
        raise ValueError(f"not a folder: {n.name}")
```

All paths go through **one** method, `at`. So `cd`, `ls` and `cat` understand `..` without a line of their own for it.

## Write: the shell
Beginners write a long `if` for every command. Better is a map from the word to a small object with one method. That is the [Command](command.html) pattern. A new command is one new entry.

```java
interface Command { String run(List<String> words); }

class Shell {
    private final Map<String, Command> commands = new HashMap<>();

    Shell(FileSystem fs) {
        add("mkdir", w -> { fs.add(w.get(0), Folder::new); return ""; });
        add("touch", w -> { fs.add(w.get(0), TextFile::new); return ""; });
        add("cd", w -> { fs.goTo(w.get(0)); return ""; });
        add("pwd", w -> fs.here().path());
        add("cat", w -> file(fs.at(w.get(0))).text);
        add("ls", w -> {
            boolean sizes = w.contains("-l");
            return fs.here().children().stream()
                .map(n -> (sizes ? n.size() + " " : "") + n.name)
                .collect(Collectors.joining(sizes ? "\n" : " "));
        });
        add("echo", w -> {                              // echo some words > file
            int arrow = w.indexOf(">");
            if (arrow < 0) return String.join(" ", w);
            file(fs.at(w.get(arrow + 1))).text = String.join(" ", w.subList(0, arrow));
            return "";
        });
    }
    void add(String name, Command command) { commands.put(name, command); }

    String run(String line) {
        List<String> words = List.of(line.split(" "));
        Command c = commands.get(words.get(0));
        if (c == null) return "unknown command: " + words.get(0);
        try { return c.run(words.subList(1, words.size())); }
        catch (IllegalArgumentException e) { return e.getMessage(); }
        catch (IndexOutOfBoundsException e) { return "a word is missing"; }
    }
    private static TextFile file(Node n) {
        if (n instanceof TextFile f) return f;
        throw new IllegalArgumentException("not a file: " + n.name);
    }
}
```
```python
Command = Callable[[list[str]], str]

class Shell:
    def __init__(self, fs: FileSystem) -> None:
        self._fs = fs
        self._commands: dict[str, Command] = {
            "mkdir": lambda w: self._make(w[0], Folder),
            "touch": lambda w: self._make(w[0], TextFile),
            "cd": self._cd,
            "pwd": lambda w: fs.here.path(),
            "cat": lambda w: self._file(w[0]).text,
            "ls": self._ls,
            "echo": self._echo,
        }

    def add(self, name: str, command: Command) -> None:
        self._commands[name] = command

    def run(self, line: str) -> str:
        words = line.split(" ")
        command = self._commands.get(words[0])
        if command is None:
            return f"unknown command: {words[0]}"
        try:
            return command(words[1:])
        except ValueError as error:
            return str(error)
        except IndexError:
            return "a word is missing"

    def _make(self, path: str, kind: Callable[[str], Node]) -> str:
        self._fs.add(path, kind)
        return ""

    def _cd(self, w: list[str]) -> str:
        self._fs.go_to(w[0])
        return ""

    def _ls(self, w: list[str]) -> str:
        nodes = self._fs.here.children()
        if "-l" in w:
            return "\n".join(f"{n.size()} {n.name}" for n in nodes)
        return " ".join(n.name for n in nodes)

    def _echo(self, w: list[str]) -> str:           # echo some words > file
        if ">" not in w:
            return " ".join(w)
        arrow = w.index(">")
        self._file(w[arrow + 1]).text = " ".join(w[:arrow])
        return ""

    def _file(self, path: str) -> TextFile:
        n = self._fs.at(path)
        if isinstance(n, TextFile):
            return n
        raise ValueError(f"not a file: {n.name}")
```

```java
FileSystem fs = new FileSystem();
Shell shell = new Shell(fs);
shell.add("size", w -> "" + fs.at(w.get(0)).size());    // a new command, one line
for (String line : List.of("mkdir /home", "mkdir /tmp", "mkdir /home/anna",
        "mkdir /home/ben", "cd /home/anna", "touch notes.txt", "touch plan.pdf",
        "touch ../ben/list.txt", "echo call Ben at twelve > notes.txt",
        "echo the plan > plan.pdf", "echo milk > ../ben/list.txt", "pwd", "ls -l",
        "cat ../ben/list.txt", "size ..", "cd notes.txt", "mkdir ../ben", "cat", "fly")) {
    String answer = shell.run(line);
    if (!answer.isEmpty()) System.out.println("> " + line + "\n" + answer);
}
Predicate<Node> isFile = n -> n instanceof TextFile;
Predicate<Node> big = n -> n.size() > 5;
Predicate<Node> pdf = n -> n.name.endsWith(".pdf");
for (Node n : fs.search("/", isFile.and(big).and(pdf.negate())))
    System.out.println("found " + n.path());

List<Future<String>> tries = new ArrayList<>();
try (ExecutorService pool = Executors.newFixedThreadPool(8)) {
    for (int i = 0; i < 20; i++) tries.add(pool.submit(() -> shell.run("touch /tmp/a")));
}
long made = tries.stream().filter(t -> t.resultNow().isEmpty()).count();
System.out.println(made + " of 20 threads made the file");
```
```python
fs = FileSystem()
shell = Shell(fs)
shell.add("size", lambda w: str(fs.at(w[0]).size()))    # a new command, one line
for line in ("mkdir /home", "mkdir /tmp", "mkdir /home/anna",
             "mkdir /home/ben", "cd /home/anna", "touch notes.txt", "touch plan.pdf",
             "touch ../ben/list.txt", "echo call Ben at twelve > notes.txt",
             "echo the plan > plan.pdf", "echo milk > ../ben/list.txt", "pwd", "ls -l",
             "cat ../ben/list.txt", "size ..", "cd notes.txt", "mkdir ../ben",
             "cat", "fly"):
    answer = shell.run(line)
    if answer:
        print("> " + line + "\n" + answer)

def is_file(n: Node) -> bool:
    return isinstance(n, TextFile)

def big(n: Node) -> bool:
    return n.size() > 5

def pdf(n: Node) -> bool:
    return n.name.endswith(".pdf")

for n in fs.search("/", lambda n: is_file(n) and big(n) and not pdf(n)):
    print("found", n.path())

with ThreadPoolExecutor(8) as pool:
    tries = [pool.submit(shell.run, "touch /tmp/a") for _ in range(20)]
print(sum(t.result() == "" for t in tries), "of 20 threads made the file")
```
```text
> pwd
/home/anna
> ls -l
18 notes.txt
8 plan.pdf
> cat ../ben/list.txt
milk
> size ..
30
> cd notes.txt
not a folder: notes.txt
> mkdir ../ben
exists already: ben
> cat
a word is missing
> fly
unknown command: fly
found /home/anna/notes.txt
1 of 20 threads made the file
```

## Search with conditions
Interviewers like to ask for this part alone: "All files that are bigger than 5 and do not end with .pdf." Do not write one method for each wish. `search` walks through the tree and asks one question for each node. The question is built from small ones. This is the [Specification](specification.html) idea.

::stack The search asks three small questions
cols: node | is it a file? | bigger than 5? | not a .pdf? | found
{plain} /home/anna | no | | | no
{good} notes.txt, 18 | yes | yes | yes | **yes**
{hot} plan.pdf, 8 | yes | yes | no | no
{hot} list.txt, 4 | yes | no | | no
::

## Change: two hands in one folder
::lanes Two threads make the same file
x: 0, 1, 2, 3, 4
lane thread 1 :: 0-1 put "a" if absent:ok; 1-4 writes into it
lane thread 2 :: 1-2 "a" is there, error:hot
mark 1: looking and putting is one step
::

Each folder has its own lock and gives away only a **copy** of its list of children. So `ls` never breaks while somebody else adds a file.

The hard case is **moving** a file. Two folders change, and nobody should see the file twice or not at all. Simple and right: one lock for the whole tree that many readers can share, but only one writer can hold. It is called a **read-write lock**. With a lock for each folder you must take both in a fixed order, for example by path, or two moves block each other for ever.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} `rm`, `mv`, `cp` | one entry each. `mv` must refuse to move a folder into itself
{good} A second look for `ls` | the look becomes a [Strategy](strategy.html)
{tcp} Links to other files | a third kind of `Node`. The search must remember where it was, or it runs in a circle
{warm} `size` of a huge tree is slow | keep the size in each folder, and tell all parents after each change
::

## How to say it
> "Files and folders are a composite: both are nodes with a name and a size, and a folder asks its children. One method resolves a path by walking from the root or from the current folder. The shell is a map from a word to a command object, so a new command is one entry, and errors are caught in one place. For searching I walk the tree once with a predicate, and small predicates are combined. A folder adds a child with put if absent under its lock. For moving I would use one read-write lock for the tree."

## The official words
| They say | It means |
| **Directory** | The official word for a folder |
| **Recursion** | A folder asks its children, and they ask theirs |
| **Current working directory** | The folder where you are now |
| **Path resolution** | Walking along a path until you find the node |
| **Tree traversal** | Visiting every node of the tree |
| **Leaf** | A node without children, here a file |

!! A folder and a file are both nodes. The folder asks its children, and so on down.
!! One method for all paths: start at the root or here, then step by step.
!! A command is an object in a map. A search condition is an object too, and small ones combine.

?? Why does `Folder` contain `Node` and not `TextFile`?
A folder may hold files and other folders. If it holds nodes, it does not need to know which kind it has.
?? What is the difference between an absolute and a relative path?
An absolute path begins with `/` and starts at the root. A relative path starts at the folder where you are now.
?? What does `..` do in the root folder?
Nothing. The root has no parent, so you stay there.
?? How do you add a command without touching the old ones?
Put a new entry into the map: the word and an object with the method `run`.
?? Why does `children()` give back a copy?
Somebody could add a file while another thread goes through the list. With a copy the walk is safe.
