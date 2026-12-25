title: Template method: the order is fixed, some steps are open
sum: The parent class writes the plan, the children fill the gaps. And why many people take a function instead today.
words: template method pattern abstract class hook skeleton algorithm steps override final protected inheritance hollywood principle backup
code: backup backup func
---
Several jobs follow the **same plan**, only one or two steps differ. The **template method** pattern writes the plan once, in a parent class. The open steps are gaps that each child class fills.

> ex: A form with gaps|A form for a school trip has printed text and empty lines: name, food, phone number. Everybody fills in something else. But the order is printed, and nobody can leave out the signature. The parent class is the printed form, the children write into the gaps.

## The problem: copied plans drift apart
Every night a company saves two things: the photos and the data of the shop. Somebody wrote the first class, and the second one was made with copy and paste.

::cells Two copies of the same plan. Who sees the difference?
row Photos: collect:ok, pack:ok, check:ok, store:ok, report:ok
row Shop: collect:ok, pack:ok, :gap, store:ok, report:ok
note: The shop backup never checks the file. For two years nobody noticed it
::

Four of five steps are the same. When a step is added to the plan, somebody has to think of **all** copies.

## The pattern
::uml The parent holds the plan, the children fill the gaps
abstract NightlyBackup:hl@1,0 | + run() {final} | # name(): String* | # collect(): List* | # before() | # after() | - pack(parts): String | - check(parts)
PhotoBackup@0.3,1 | # name() | # collect()
ShopBackup@1.7,1 | # name() | # collect() | # before() | # after()
PhotoBackup --|> NightlyBackup
ShopBackup --|> NightlyBackup
::

There are three kinds of steps. Learn them well, interviewers ask for them.

::stack Three kinds of steps
cols: kind | who writes it | here
{plain} Fixed step | only the parent, `private` or `final` | pack, check, store
{hot} Open step (abstract) | every child **must** write it | name, collect
{good} Hook | empty in the parent, a child **may** fill it | before, after
::

```java
import java.util.*;

abstract class NightlyBackup {
    /** The template method: final, so no child can change the order. */
    final void run() {
        System.out.println(name() + ":");
        before();
        try {
            List<String> parts = collect();
            check(parts);
            System.out.println("  stored " + pack(parts));
        } finally {
            after();                                      // also when something failed
        }
    }

    protected abstract String name();                     // open steps
    protected abstract List<String> collect();

    protected void before() { }                           // hooks, empty at first
    protected void after() { }

    private void check(List<String> parts) {              // fixed steps
        if (parts.isEmpty()) throw new IllegalStateException("nothing to save");
    }
    private String pack(List<String> parts) {
        return name() + ".zip with " + parts.size() + " parts";
    }
}

class PhotoBackup extends NightlyBackup {
    @Override protected String name() { return "photos"; }
    @Override protected List<String> collect() { return List.of("beach.jpg", "cat.jpg"); }
}

class ShopBackup extends NightlyBackup {
    private final List<String> tables;
    ShopBackup(List<String> tables) { this.tables = tables; }
    @Override protected String name() { return "shop"; }
    @Override protected List<String> collect() { return tables; }
    @Override protected void before() { System.out.println("  shop: read only"); }
    @Override protected void after() { System.out.println("  shop: open again"); }
}
```
```python
from abc import ABC, abstractmethod
from typing import final

class NightlyBackup(ABC):
    @final
    def run(self) -> None:
        """The template method: no child should change the order."""
        print(f"{self._name()}:")
        self._before()
        try:
            parts = self._collect()
            self._check(parts)
            print(f"  stored {self._pack(parts)}")
        finally:
            self._after()  # also when something failed

    @abstractmethod
    def _name(self) -> str: ...  # open steps
    @abstractmethod
    def _collect(self) -> list[str]: ...

    def _before(self) -> None:  # hooks, empty at first
        pass
    def _after(self) -> None:
        pass

    def _check(self, parts: list[str]) -> None:  # fixed steps
        if not parts:
            raise ValueError("nothing to save")
    def _pack(self, parts: list[str]) -> str:
        return f"{self._name()}.zip with {len(parts)} parts"

class PhotoBackup(NightlyBackup):
    def _name(self) -> str:
        return "photos"
    def _collect(self) -> list[str]:
        return ["beach.jpg", "cat.jpg"]

class ShopBackup(NightlyBackup):
    def __init__(self, tables: list[str]) -> None:
        self._tables = tables
    def _name(self) -> str:
        return "shop"
    def _collect(self) -> list[str]:
        return self._tables
    def _before(self) -> None:
        print("  shop: read only")
    def _after(self) -> None:
        print("  shop: open again")
```

```java
List<NightlyBackup> tonight = List.of(
        new PhotoBackup(),
        new ShopBackup(List.of("orders", "customers", "prices")),
        new ShopBackup(List.of()));                       // something is wrong here
for (NightlyBackup b : tonight) {
    try { b.run(); }
    catch (IllegalStateException e) { System.out.println("  FAILED: " + e.getMessage()); }
}
```
```python
tonight: list[NightlyBackup] = [
    PhotoBackup(),
    ShopBackup(["orders", "customers", "prices"]),
    ShopBackup([]),  # something is wrong here
]
for b in tonight:
    try:
        b.run()
    except ValueError as e:
        print(f"  FAILED: {e}")
```
```text
photos:
  stored photos.zip with 2 parts
shop:
  shop: read only
  stored shop.zip with 3 parts
  shop: open again
shop:
  shop: read only
  shop: open again
  FAILED: nothing to save
```

Look at the last backup. It failed, and still the shop opened again, because the parent wrote `finally` **once** for everybody. This is the strength of the pattern: difficult things such as order, cleaning up and checks are right in one place.

::activity The plan with its safety net
s:start@0,0 | before@1,0 | collect@2,0 | empty?:d@3,0
after:hl@4,0 | e:end@5,0 | store:ok@3,1.2
s > before
before > collect
collect > empty?
empty? > store: [no]
empty? => after: [yes]
store > after
after > e
::

## The parent calls the child
Normally a child calls its parent. Here it is the other way round: the parent runs the plan and calls the child when it needs an answer. This is sometimes called "Don't call us, we call you".

::useq The plan runs in the parent, the child answers
You:actor | b: ShopBackup, parent part | b: ShopBackup, child part
0>1: run()
1>2: before()
2-->1: read only
1>2: collect()
2-->1: 3 tables
1>1: check, pack, store
1>2: after()
2-->1: open again
1-->0: done
::

You have met this in real libraries:
- **Test frameworks**: `setUp`, your test, `tearDown`. The framework holds the order.
- **Java**: extend `AbstractList`, write `get` and `size`, and you have a complete list to read from.
- **Python**: `http.server` calls your method `do_GET` when a request comes.

## The other way: give the step from outside
The pattern needs a child class for every variant. Often one open step is enough. Then hand it over as a **function**, and no inheritance is needed. This is the [strategy](strategy.html) idea.

```java
import java.util.*;
import java.util.function.Supplier;

class Backup {
    static void run(String name, Supplier<List<String>> collect) {
        List<String> parts = collect.get();               // the open step
        if (parts.isEmpty()) throw new IllegalStateException("nothing to save");
        System.out.println("stored " + name + ".zip with " + parts.size() + " parts");
    }
}

Backup.run("photos", () -> List.of("beach.jpg", "cat.jpg"));
Backup.run("letters", () -> List.of("to-anna.txt"));
```
```python
from collections.abc import Callable

def run_backup(name: str, collect: Callable[[], list[str]]) -> None:
    parts = collect()  # the open step
    if not parts:
        raise ValueError("nothing to save")
    print(f"stored {name}.zip with {len(parts)} parts")

run_backup("photos", lambda: ["beach.jpg", "cat.jpg"])
run_backup("letters", lambda: ["to-anna.txt"])
```
```text
stored photos.zip with 2 parts
stored letters.zip with 1 parts
```

::stack Template method or strategy?
cols: | Template method | Strategy
{tcp} How it varies | A child class overrides steps | A part is given from outside
{tcp} What varies | Some steps of one plan | One whole rule
{tcp} When fixed | When the object is created | Can change at any time
{plain} Take it when | Several steps belong together | One step, or you want to combine freely
::

## Two dangers
1. **Too many gaps.** With ten open steps nobody understands the plan any more. Two to four are fine.
2. **The hidden trap.** A child overrides a hook and forgets to call the parent's version, if the parent does something there. Keep hooks **empty** in the parent, then nobody can forget anything.

::flow How many steps are open?
0 to 1:p@0,0 | 2 to 4:p@0,1 | 5 or more:p@0,2
Hand over a function:ok@1.8,0 | Template method:ok@1.8,1 | Split the plan first:bad@1.8,2
0 to 1 > Hand over a function
2 to 4 > Template method
5 or more => Split the plan first
::

> tip: In an interview|"All games run the same way: set up, play turns until somebody wins, show the result. I put this loop into the parent class and mark it final. Chess and tic tac toe fill in the move and the check for a winner."

## The official words
| They say | It means |
| **Skeleton** | The plan in the parent, with gaps for the children |
| **Hollywood principle** | "Don't call us, we call you": the parent calls the child |
| **Inversion of control (IoC)** | The framework calls your code, not the other way round |
| **Primitive operation** | The book's name for an open step |
| **Subclass** | The child class that fills the gaps |

!! The parent class fixes the order of the steps, the children fill the open ones.
!! Three kinds of steps: fixed, abstract (must), hook (may).
!! For a single open step, a function from outside is simpler than a child class.

?? Why is the template method marked final?
So that no child can change the order or leave out a step.
?? What is a hook?
A step that is empty in the parent. A child may fill it but does not have to.
?? Who calls whom in this pattern?
The parent runs the plan and calls the methods of the child.
?? Why did the shop open again although the backup failed?
The parent calls `after()` in a `finally` block, so it runs in every case.
?? When is a strategy the better choice?
When only one step varies, when it should change while the program runs, or when you want to combine variants freely.
