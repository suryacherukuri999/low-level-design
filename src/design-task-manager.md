title: Design a task board
sum: Cards that move from TODO to DONE, with parts, people and a history. The rules live in one place, and every filter is a small question.
words: task management system todo list to do list trello jira board card status workflow subtask composite history assignee priority filter sort predicate low level design
code: board board
---
A team writes its work on cards. Each card has a title, a person, a date, and a status that moves from "to do" to "done". You know such boards as Trello or Jira. The danger of this question is its size: comments, tags, users, lists, search. The interviewer watches if you find the **three parts that matter**: allowed moves, tasks inside tasks, and searching.

> ex: Moving to a new flat|A list hangs at the door: "pack the kitchen, call the electrician, clean". "Pack the kitchen" has parts of its own: plates, pots, fridge. Nobody may tick "pack the kitchen" while the fridge is still full. And everybody asks the list other questions: "What is mine?", "What must be done by Friday?"

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} Which steps does a card go through? | "TODO, DOING, DONE. Back is allowed, jumping is not." | a table of allowed moves
{hot} Can a task have parts? | "Yes, also parts of parts." | a task contains tasks
{hot} When is the whole done? | "When all its parts are done." | a check before DONE
{good} Must we see who changed what? | "Yes, a history for each task." | write down every change
{tcp} How do people search? | "By person, status, date, words, mixed." | filters that can be combined
{warm} Comments, files, rights? | "Same style, leave them out." | name them, go on
::

## Draw: the moves first
::state Allowed moves of a card
s:start@0,0 | TODO@1,0 | DOING:hl@2.5,0 | DONE:ok@4,0
s > TODO
TODO > DOING: begin
DOING > TODO: put back
DOING > DONE: finish, all parts done
DONE > DOING: open again
::

Where do you write this rule? Not in the screen, and not as `if` lines in three methods. Put it **into the enum**: each status knows where it may go.

::uml Step 1: the task
Task:hl@0,0.3 | - id, title | - status: Status | - person: String | - due: Date | - parts: List | - history: List | ~ move(to, who) | ~ assign(person, who)
enum Status:new@2,0 | TODO | DOING | DONE | + mayBecome(next): boolean
record Event:new@2,1.5 | + who: String | + what: String
Task --> 1 Status
Task *--> 0..* Task: parts
Task *--> 0..* Event: history
::

The line from `Task` back to itself is the [Composite](composite.html) idea: a part is again a full task, with a person, a date and parts of its own. No second class `SubTask` is needed.

## Draw: the board and its questions
::uml Step 2: one door for all changes
Board:hl@0,0.3 | - tasks: Map | - listeners: List | + add(title, due, inside): int | + move(id, status, who) | + assign(id, person, who) | + find(filter, order): List
Task:dim@2,0.3
interface Filter:new@0,2.2 | + test(task): boolean
interface Order:new@1.3,2.2 | + compare(a, b): int
interface Listener:new@2.6,2.2 | + changed(task, event)
Board *--> 0..* Task
Board ..> Filter
Board ..> Order
Board --> 0..* Listener: tells
::

Everybody who wants to change something goes through `Board`. Then one lock, one history rule and one place for messages are enough.

**Do not write** `findByPerson`, `findByStatus`, `findByPersonAndStatus`. With five wishes you would need 31 methods. Write **one** method `find(filter)`, where the filter is a small yes/no question. Such questions can be joined with "and", as in [Specification](specification.html).

::bars Methods needed for 5 search wishes
one method per mix | 2 × 2 × 2 × 2 × 2 - 1 = 31 | 31 | hot
filters joined by "and" | 1 method and 5 small filters | 6 | good
::

::useq Ben wants to finish the kitchen too early
Ben:actor | b: Board | k: Task kitchen
0>1: move(1, DONE, "Ben")
1>2: move(DONE, "Ben")
2>2: DOING to DONE allowed? yes
2>2: all parts done? fridge is not
2-->1: error: 1 part is open
1-->0: error, nothing changed
::

## Write
```java
import java.time.LocalDate;
import java.util.*;
import java.util.function.*;

enum Status {
    TODO, DOING, DONE;
    boolean mayBecome(Status next) { return Math.abs(ordinal() - next.ordinal()) == 1; }
}
record Event(String who, String what) { }

class Task {
    final int id;
    final String title;
    final LocalDate due;
    private final List<Task> parts = new ArrayList<>();
    private final List<Event> history = new ArrayList<>();
    private Status status = Status.TODO;
    private String person = "nobody";

    Task(int id, String title, LocalDate due) {
        this.id = id;
        this.title = title;
        this.due = due;
    }

    Status status() { return status; }
    String person() { return person; }
    List<Event> history() { return List.copyOf(history); }
    void addPart(Task t) {
        if (status == Status.DONE) throw new IllegalStateException("already done");
        parts.add(t);
    }
    Event move(Status next, String who) {
        if (!status.mayBecome(next))
            throw new IllegalStateException(status + " cannot become " + next);
        long open = parts.stream().filter(t -> t.status != Status.DONE).count();
        if (next == Status.DONE && open > 0)
            throw new IllegalStateException(open + " part(s) still open");
        Event e = new Event(who, status + " to " + next);
        status = next;
        history.add(e);
        return e;
    }
    Event assign(String newPerson, String who) {
        Event e = new Event(who, person + " to " + newPerson);
        person = newPerson;
        history.add(e);
        return e;
    }
}

class Board {
    private final Map<Integer, Task> tasks = new LinkedHashMap<>();
    private final List<BiConsumer<Task, Event>> listeners = new ArrayList<>();

    synchronized void listen(BiConsumer<Task, Event> l) { listeners.add(l); }

    synchronized int add(String title, LocalDate due, Integer inside) {
        Task t = new Task(tasks.size() + 1, title, due);
        if (inside != null) get(inside).addPart(t);
        tasks.put(t.id, t);
        return t.id;
    }
    synchronized void move(int id, Status next, String who) {
        tell(id, get(id).move(next, who));
    }
    synchronized void assign(int id, String person, String who) {
        tell(id, get(id).assign(person, who));
    }

    synchronized List<Task> find(Predicate<Task> filter, Comparator<Task> order) {
        return tasks.values().stream().filter(filter).sorted(order).toList();
    }
    synchronized List<Event> history(int id) { return get(id).history(); }

    private Task get(int id) {
        Task t = tasks.get(id);
        if (t == null) throw new IllegalArgumentException("no task " + id);
        return t;
    }
    private void tell(int id, Event e) { for (var l : listeners) l.accept(get(id), e); }
}
```
```python
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date
from enum import IntEnum
from threading import Lock

class Status(IntEnum):
    TODO = 0
    DOING = 1
    DONE = 2

    def may_become(self, next_status: "Status") -> bool:
        return abs(self - next_status) == 1

@dataclass(frozen=True)
class Event:
    who: str
    what: str

class Task:
    def __init__(self, id: int, title: str, due: date) -> None:
        self.id = id
        self.title = title
        self.due = due
        self.status = Status.TODO
        self.person = "nobody"
        self._parts: list[Task] = []
        self.history: list[Event] = []

    def add_part(self, t: "Task") -> None:
        if self.status is Status.DONE:
            raise ValueError("already done")
        self._parts.append(t)

    def move(self, to: Status, who: str) -> Event:
        if not self.status.may_become(to):
            raise ValueError(f"{self.status.name} cannot become {to.name}")
        still_open = sum(t.status is not Status.DONE for t in self._parts)
        if to is Status.DONE and still_open:
            raise ValueError(f"{still_open} part(s) still open")
        e = Event(who, f"{self.status.name} to {to.name}")
        self.status = to
        self.history.append(e)
        return e

    def assign(self, person: str, who: str) -> Event:
        e = Event(who, f"{self.person} to {person}")
        self.person = person
        self.history.append(e)
        return e

Filter = Callable[[Task], bool]
Listener = Callable[[Task, Event], None]

class Board:
    def __init__(self) -> None:
        self._tasks: dict[int, Task] = {}
        self._listeners: list[Listener] = []
        self._lock = Lock()

    def listen(self, listener: Listener) -> None:
        with self._lock:
            self._listeners.append(listener)

    def add(self, title: str, due: date, inside: int | None = None) -> int:
        with self._lock:
            t = Task(len(self._tasks) + 1, title, due)
            if inside is not None:
                self._get(inside).add_part(t)
            self._tasks[t.id] = t
            return t.id

    def move(self, id: int, to: Status, who: str) -> None:
        with self._lock:
            self._tell(id, self._get(id).move(to, who))

    def assign(self, id: int, person: str, who: str) -> None:
        with self._lock:
            self._tell(id, self._get(id).assign(person, who))

    def find(self, wanted: Filter, order: Callable[[Task], date]) -> list[Task]:
        with self._lock:
            return sorted(filter(wanted, self._tasks.values()), key=order)

    def history(self, id: int) -> list[Event]:
        with self._lock:
            return list(self._get(id).history)

    def _get(self, id: int) -> Task:
        if id not in self._tasks:
            raise ValueError(f"no task {id}")
        return self._tasks[id]

    def _tell(self, id: int, e: Event) -> None:
        for listener in self._listeners:
            listener(self._get(id), e)
```

Look at `move` in `Task`: it asks two questions, "is this step allowed?" and "are the parts done?", and **only then** it changes something. If one answer is no, nothing has changed. The moving day:

```java
var april = (java.util.function.IntFunction<LocalDate>) d -> LocalDate.of(2027, 4, d);
Board b = new Board();
b.listen((t, e) ->
    System.out.println("  [" + t.title + "] " + e.what() + " by " + e.who()));
int kitchen = b.add("pack the kitchen", april.apply(9), null);
int plates = b.add("wrap the plates", april.apply(7), kitchen);
int fridge = b.add("empty the fridge", april.apply(8), kitchen);
b.assign(kitchen, "Ben", "Anna");
b.assign(fridge, "Ben", "Anna");
b.move(plates, Status.DOING, "Cara");
b.move(plates, Status.DONE, "Cara");
b.move(kitchen, Status.DOING, "Ben");
try { b.move(kitchen, Status.DONE, "Ben"); }
catch (IllegalStateException e) { System.out.println("no: " + e.getMessage()); }
try { b.move(fridge, Status.DONE, "Ben"); }
catch (IllegalStateException e) { System.out.println("no: " + e.getMessage()); }

Predicate<Task> isBens = t -> t.person().equals("Ben");
Predicate<Task> isOpen = t -> t.status() != Status.DONE;
Predicate<Task> dueByThe8th = t -> !t.due.isAfter(april.apply(8));
Comparator<Task> byDate = Comparator.comparing(t -> t.due);
for (Task t : b.find(isBens.and(isOpen), byDate)) System.out.println("Ben: " + t.title);
for (Task t : b.find(isBens.and(isOpen).and(dueByThe8th), byDate))
    System.out.println("Ben, soon: " + t.title);
```
```python
def april(day: int) -> date:
    return date(2027, 4, day)

b = Board()
b.listen(lambda t, e: print(f"  [{t.title}] {e.what} by {e.who}"))
kitchen = b.add("pack the kitchen", april(9))
plates = b.add("wrap the plates", april(7), kitchen)
fridge = b.add("empty the fridge", april(8), kitchen)
b.assign(kitchen, "Ben", "Anna")
b.assign(fridge, "Ben", "Anna")
b.move(plates, Status.DOING, "Cara")
b.move(plates, Status.DONE, "Cara")
b.move(kitchen, Status.DOING, "Ben")
for card in (kitchen, fridge):
    try:
        b.move(card, Status.DONE, "Ben")
    except ValueError as error:
        print("no:", error)

def is_bens(t: Task) -> bool:
    return t.person == "Ben"

def is_open(t: Task) -> bool:
    return t.status is not Status.DONE

def due_by_the_8th(t: Task) -> bool:
    return t.due <= april(8)

def all_of(*filters: Filter) -> Filter:
    return lambda t: all(f(t) for f in filters)

for t in b.find(all_of(is_bens, is_open), order=lambda t: t.due):
    print("Ben:", t.title)
for t in b.find(all_of(is_bens, is_open, due_by_the_8th), order=lambda t: t.due):
    print("Ben, soon:", t.title)
```
```text
  [pack the kitchen] nobody to Ben by Anna
  [empty the fridge] nobody to Ben by Anna
  [wrap the plates] TODO to DOING by Cara
  [wrap the plates] DOING to DONE by Cara
  [pack the kitchen] TODO to DOING by Ben
no: 1 part(s) still open
no: TODO cannot become DONE
Ben: empty the fridge
Ben: pack the kitchen
Ben, soon: empty the fridge
```

::tree The cards after this morning
pack the kitchen, Ben, DOING*
  wrap the plates, Cara, DONE
  empty the fridge, Ben, TODO*
::

> tip: Name one hole yourself: if somebody opens a **part** again, the whole may still say DONE. The fix: a task also knows the task above it, and a part may only be opened while the whole is open.

## Change: two people, one card
Anna gives a card to Cara. In the same second Ben gives it to Dev. Without a lock both read "nobody", both write, and the history shows two changes that both start with "nobody".

::lanes Two changes of one card, one after the other
x: 0, 1, 2, 3, 4
lane Anna :: 0-1 lock:ok; 1-2 to Cara:ok
lane Ben :: 0-2 waits; 2-3 lock:ok; 3-4 to Dev:ok
mark 2: Ben now sees "Cara", history is right
::

One lock for the board is a good first answer: a team changes a few cards a minute. But a lock does not help when Ben looks at an **old screen**. For that each card gets a **version number**: "change it, if it is still version 7". If not, Ben sees the new card first. More in [Concurrency](concurrency.html).

> warn: In this short version the listeners are called while the lock is held. That is fine for a list on the screen. A listener that sends mail must only put the message into a queue, otherwise the whole board waits for the mail server.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Search by word or tag | one more small filter, `Board` stays as it is
{good} A mail when a card is mine | one more listener
{good} Each team has its own steps | the table of moves becomes data in the board: `Map<Status, Set<Status>>`
{warm} Comments and files | two more lists in the card, with who and when
{warm} "Undo" | each `Event` also keeps old and new value, see [Command](command.html)
{hot} Who may change what? | a check in front of `Board`, see [Proxy](proxy.html)
::

## How to say it
> "The heart is a task with a status and a table of allowed moves, kept in the enum. A task can contain tasks, and it can only become done when its parts are done. All changes go through the board, which holds the lock, writes the history and tells the listeners. For search I have one find method that takes a filter, and filters can be joined, so a new wish does not need a new method."

## The official words
| They say | It means |
| **Workflow** | The allowed way of a card, from TODO to DONE |
| **Assignee** | The person who has the card |
| **Audit trail** | The history: who changed what |
| **Optimistic locking** | The version number: a change counts only if nobody was faster |

!! The allowed moves live in one place, the status itself.
!! A part of a task is again a task: one class, one line back to itself.
!! One `find` with small filters replaces dozens of search methods.

?? Where do you write the rule "TODO may not jump to DONE"?
In the enum `Status`, method `mayBecome`. So every way of changing a card, screen, import or program, meets the same rule.
?? Why is there no class SubTask?
A part has the same data and the same moves as a task. With the Composite idea one class is enough, and parts of parts work without new code.
?? What is wrong with findByPersonAndStatus?
Each new wish doubles the number of possible mixes. One `find(filter)` with small yes/no questions that can be joined needs only one more filter per wish.
?? Why does move check everything before it changes something?
If a check fails, the card must stay as it was. First ask, then change: so there is never a half changed card.
?? A lock is there, but Ben overwrites Anna's change from an old screen. What helps?
A version number on each card. The change is only accepted if the version is still the one that Ben has seen.
