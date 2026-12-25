title: Design a library
sum: A title is not a copy. Once you see this, lending, waiting and fines fall into place almost by themselves.
words: library management system book magazine copy loan member borrow return hold reservation queue fine due date search state machine catalog low level design
code: library library library
---
People borrow books and bring them back. If all copies are lent, you can wait for the next one. This is one of the oldest questions, and most people lose points in the first two minutes: they write **one** class `Book` for two different things.

> ex: One game, three boxes|Your neighbour lends board games. "Can I have the chess game?" The game is an idea: it has a name and rules. What you carry home is **one box**, number 2, with a scratch on the lid. If box 2 is away, box 3 may still be there. The list at the door speaks about boxes, never about "the game".

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} Several copies of one book? | "Yes, that is normal." | title and copy are two classes
{good} Only books? | "Also magazines, later films." | a kind, with its own rules
{good} How long, how many? | "Books 21 days, magazines 7. At most 3 loans." | numbers in one place
{hot} All copies are lent? | "Then people wait in a line." | a queue per title
{tcp} Too late? | "20 cents a day." | the date must come from outside
{tcp} How do people search? | "Title or author." | one filter method
{warm} Member cards, payment? | "Leave it." | a member is a name here
::

## Name
::cells Two things that people both call "a book"
row title: Trees of the City by Olsen:new
row copies: copy 1, copy 2, copy 3
row where: with Anna:hot, on the shelf:ok, with Ben:hot
note: One title, three copies. Search looks for titles, a loan is about a copy.
::

And a third thing hides in the sentence "Anna has copy 1 until 22 March". Whose data is this date? Not the title's, not the copy's (next month it has another one), not Anna's (who has three books at home). It belongs to the **loan**: a small object that connects a person, a copy and a date. When you find data that fits nowhere, a class is missing.

## Draw
::uml Step 1: title, copy, loan
record Title:new@0,0 | + name: String | + author: String | + kind: Kind
Copy:hl@1.5,0 | + number: int | - state: State | - keptFor: String | + isFreeFor(member): boolean
record Loan:ok@3,0 | + copy: Copy | + member: String | + due: Date
enum Kind@0,1.5 | BOOK 21 days | MAGAZINE 7 days
enum State@1.5,1.5 | ON_SHELF | LENT | KEPT
Copy --> 1 Title: of
Loan --> 1 Copy: for
Title --> 1 Kind
Copy --> 1 State
::

Why three states and not only "lent, yes or no"? Think of Cara, who waits for the book. When it comes back, it must **not** go to the shelf, where somebody else would take it. It is kept for Cara.

::state The life of one copy
s:start@0,0 | ON_SHELF:ok@1,0 | LENT:hl@3,0 | KEPT:new@3,1.3
s > ON_SHELF
ON_SHELF > LENT: borrow
LENT > ON_SHELF: back, nobody waits
LENT > KEPT: back, Cara waits
KEPT > LENT: Cara borrows
::

::uml Step 2: the library is the only door
Library:hl@0,0.4 | - copies: List | - loans: Map | - waiting: Map of Title to Queue | - today: Clock | + borrow(member, title): Loan | + waitFor(member, title) | + giveBack(copyNumber): int | + find(filter): List
Copy:dim@1.8,0
record Loan:dim@1.8,0.8
interface Notice:new@1.8,1.7 | + ready(member, title)
Library *--> 1..* Copy
Library *--> 0..* Loan: open loans
Library --> 1 Notice: tells
::

## Write
```java
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.function.*;

enum Kind {
    BOOK(21), MAGAZINE(7);
    final int days;
    Kind(int days) { this.days = days; }
}
record Title(String name, String author, Kind kind) { }

class Copy {
    enum State { ON_SHELF, LENT, KEPT }
    final int number;
    final Title title;
    private State state = State.ON_SHELF;
    private String keptFor = "";

    Copy(int number, Title title) { this.number = number; this.title = title; }

    State state() { return state; }
    boolean isFreeFor(String member) {
        return state == State.ON_SHELF || state == State.KEPT && keptFor.equals(member);
    }
    void lend() { state = State.LENT; }
    void backToShelf() { state = State.ON_SHELF; }
    void keepFor(String member) { state = State.KEPT; keptFor = member; }
}
record Loan(Copy copy, String member, LocalDate due) { }
```
```python
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, timedelta
from enum import Enum
from threading import RLock

class Kind(Enum):
    BOOK = 21           # days
    MAGAZINE = 7

@dataclass(frozen=True)
class Title:
    name: str
    author: str
    kind: Kind

class State(Enum):
    ON_SHELF = 0
    LENT = 1
    KEPT = 2

class Copy:
    def __init__(self, number: int, title: Title) -> None:
        self.number = number
        self.title = title
        self.state = State.ON_SHELF
        self._kept_for = ""

    def is_free_for(self, member: str) -> bool:
        return self.state is State.ON_SHELF or (
            self.state is State.KEPT and self._kept_for == member)

    def lend(self) -> None:
        self.state = State.LENT

    def back_to_shelf(self) -> None:
        self.state = State.ON_SHELF

    def keep_for(self, member: str) -> None:
        self.state = State.KEPT
        self._kept_for = member

@dataclass(frozen=True)
class Loan:
    copy: Copy
    member: str
    due: date
```

The library now only connects these parts. `today` is handed in from outside, so that the demo can jump from 1 March to 25 March.

```java
class Library {
    static final int MAX_LOANS = 3, CENTS_PER_DAY = 20;
    private final List<Copy> copies = new ArrayList<>();
    private final Map<Integer, Loan> loans = new HashMap<>();
    private final Map<Title, Deque<String>> waiting = new HashMap<>();
    private final Supplier<LocalDate> today;
    private final BiConsumer<String, Title> notice;

    Library(Supplier<LocalDate> today, BiConsumer<String, Title> notice) {
        this.today = today;
        this.notice = notice;
    }
    synchronized void add(Title t, int howMany) {
        for (int i = 0; i < howMany; i++) copies.add(new Copy(copies.size() + 1, t));
    }
    synchronized Loan borrow(String member, Title t) {
        long has = loans.values().stream().filter(l -> l.member().equals(member)).count();
        if (has >= MAX_LOANS)
            throw new IllegalStateException(member + " has " + has + " loans");
        Copy copy = freeCopy(member, t);
        if (copy == null) throw new IllegalStateException("no copy free for " + member);
        copy.lend();
        Loan loan = new Loan(copy, member, today.get().plusDays(t.kind().days));
        loans.put(copy.number, loan);
        return loan;
    }
    synchronized void waitFor(String member, Title t) {
        if (freeCopy(member, t) != null) throw new IllegalStateException("a copy is free");
        waiting.computeIfAbsent(t, k -> new ArrayDeque<>()).add(member);
    }
    synchronized int giveBack(int copyNumber) {
        Loan loan = loans.remove(copyNumber);
        if (loan == null) throw new IllegalArgumentException("not lent: " + copyNumber);
        Copy copy = loan.copy();
        Deque<String> line = waiting.getOrDefault(copy.title, new ArrayDeque<>());
        if (line.isEmpty()) copy.backToShelf();
        else {
            String next = line.poll();
            copy.keepFor(next);
            notice.accept(next, copy.title);
        }
        long late = ChronoUnit.DAYS.between(loan.due(), today.get());
        return (int) Math.max(0, late) * CENTS_PER_DAY;
    }
    synchronized List<Title> find(Predicate<Title> filter) {
        return copies.stream().map(c -> c.title).distinct().filter(filter).toList();
    }
    private Copy freeCopy(String member, Title t) {
        Copy found = null;
        for (Copy c : copies)
            if (c.title.equals(t) && c.isFreeFor(member))
                if (found == null || c.state() == Copy.State.KEPT) found = c;
        return found;
    }
}
```
```python
class Library:
    MAX_LOANS = 3
    CENTS_PER_DAY = 20

    def __init__(self, today: Callable[[], date],
                 notice: Callable[[str, Title], None]) -> None:
        self._today = today
        self._notice = notice
        self._copies: list[Copy] = []
        self._loans: dict[int, Loan] = {}
        self._waiting: dict[Title, deque[str]] = {}
        self._lock = RLock()

    def add(self, t: Title, how_many: int) -> None:
        with self._lock:
            for _ in range(how_many):
                self._copies.append(Copy(len(self._copies) + 1, t))

    def borrow(self, member: str, t: Title) -> Loan:
        with self._lock:
            has = sum(loan.member == member for loan in self._loans.values())
            if has >= self.MAX_LOANS:
                raise ValueError(f"{member} has {has} loans")
            copy = self._free_copy(member, t)
            if copy is None:
                raise ValueError(f"no copy free for {member}")
            copy.lend()
            loan = Loan(copy, member, self._today() + timedelta(days=t.kind.value))
            self._loans[copy.number] = loan
            return loan

    def wait_for(self, member: str, t: Title) -> None:
        with self._lock:
            if self._free_copy(member, t):
                raise ValueError("a copy is free")
            self._waiting.setdefault(t, deque()).append(member)

    def give_back(self, copy_number: int) -> int:
        with self._lock:
            loan = self._loans.pop(copy_number, None)
            if loan is None:
                raise ValueError(f"not lent: {copy_number}")
            copy = loan.copy
            line = self._waiting.get(copy.title)
            if not line:
                copy.back_to_shelf()
            else:
                next_member = line.popleft()
                copy.keep_for(next_member)
                self._notice(next_member, copy.title)
            late = (self._today() - loan.due).days
            return max(0, late) * self.CENTS_PER_DAY

    def find(self, wanted: Callable[[Title], bool]) -> list[Title]:
        with self._lock:
            titles = dict.fromkeys(c.title for c in self._copies)
            return [t for t in titles if wanted(t)]

    def _free_copy(self, member: str, t: Title) -> Copy | None:
        free = [c for c in self._copies if c.title == t and c.is_free_for(member)]
        kept = [c for c in free if c.state is State.KEPT]
        return next(iter(kept + free), None)
```

`freeCopy` prefers the copy that is **kept** for this member. Otherwise Cara would take one from the shelf, and the kept copy would stand behind the desk for ever.

::useq Anna brings copy 1 back, Cara waits
Anna:actor | lib: Library | c: Copy 1 | n: Notice
0>1: giveBack(1)
1>1: remove the loan, line has Cara
1>2: keepFor("Cara")
2-->1: KEPT
1>>3: ready("Cara", Trees)
1-->0: 60 cents, 3 days late
::

```java
LocalDate[] now = { LocalDate.of(2027, 3, 1) };
Title trees = new Title("Trees of the City", "Olsen", Kind.BOOK);
Title garden = new Title("Garden Monthly", "Olsen and Park", Kind.MAGAZINE);
Library lib = new Library(() -> now[0],
    (who, t) -> System.out.println("  to " + who + ": " + t.name() + " is here"));
lib.add(trees, 2);
lib.add(garden, 1);
for (Title t : lib.find(t -> t.author().contains("Olsen"))) System.out.println(t.name());
System.out.println("Anna until " + lib.borrow("Anna", trees).due());
System.out.println("Ben until " + lib.borrow("Ben", trees).due());
lib.waitFor("Cara", trees);

now[0] = LocalDate.of(2027, 3, 25);
System.out.println("Anna pays " + lib.giveBack(1) + " cents");
try { lib.borrow("Dev", trees); }
catch (IllegalStateException e) { System.out.println(e.getMessage()); }
System.out.println("Cara until " + lib.borrow("Cara", trees).due());
```
```python
now = [date(2027, 3, 1)]
trees = Title("Trees of the City", "Olsen", Kind.BOOK)
garden = Title("Garden Monthly", "Olsen and Park", Kind.MAGAZINE)
lib = Library(lambda: now[0], lambda who, t: print(f"  to {who}: {t.name} is here"))
lib.add(trees, 2)
lib.add(garden, 1)
for t in lib.find(lambda t: "Olsen" in t.author):
    print(t.name)
print("Anna until", lib.borrow("Anna", trees).due)
print("Ben until", lib.borrow("Ben", trees).due)
lib.wait_for("Cara", trees)

now[0] = date(2027, 3, 25)
print("Anna pays", lib.give_back(1), "cents")
try:
    lib.borrow("Dev", trees)
except ValueError as error:
    print(error)
print("Cara until", lib.borrow("Cara", trees).due)
```
```text
Trees of the City
Garden Monthly
Anna until 2027-03-22
Ben until 2027-03-22
  to Cara: Trees of the City is here
Anna pays 60 cents
no copy free for Dev
Cara until 2027-04-15
```

## Change: two desks, one copy
Two people stand at two desks and want the last copy. "Is it free?" and "lend it" must be **one step**, so both happen under one lock. The same holds for giving back: between "it is back" and "it is kept for Cara" nobody may see the copy as free.

::lanes Giving back in one step
x: 0, 1, 2, 3, 4
lane Desk 1 :: 0-1 back:ok; 1-2 for Cara:ok
lane Desk 2 :: 0-2 Dev waits; 2-4 Dev, none is free:hot
mark 2: Dev never sees it as free
::

> warn: Do not send the message to Cara while you hold the lock if it goes over the network. Put it into a queue, then the desk stays fast.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Films, 3 days | one more line in the enum `Kind`
{good} Search by year | one more filter
{tcp} Kept only for three days | `KEPT` gets an end date. Then the next in the line, or back to the shelf
{tcp} Keep it longer | a new `due` date, but only if nobody waits for the title
{warm} Open fines block a member | now `Member` becomes a class: it has data and a rule of its own
{warm} Several branches | a copy also has a place, `freeCopy` looks at the near one first
::

## How to say it
> "I separate the title, which people search, from the copy, which they carry home, and the loan, which connects a copy, a member and a date. A copy is on the shelf, lent, or kept for somebody. When it comes back, the library looks into the waiting line of that title in the same step, so nobody else can take it. The current date is handed in, that makes fines easy to test."

## The official words
| They say | It means |
| **Catalog** | All titles that people can search |
| **Reservation, hold** | Waiting for a title. The copy is then kept for you |
| **Overdue** | Not brought back in time |
| **Association class** | A class that connects two others, such as the loan |
| **FIFO (first in, first out)** | Whoever came first is served first: the waiting line |
| **Dependency injection** | Date and message sender are handed in from outside |

!! Title, copy and loan are three things. The due date belongs to the loan.
!! A copy that somebody waits for is KEPT, it never goes back to the shelf first.
!! Date and message sender come from outside, so the rules can be tested.

?? Why is one class Book not enough?
The name and the author exist once, but every copy has its own state. With one class you would copy the name five times, or you could not say which copy Anna has.
?? Where do you store the date until which Anna may keep the book?
In the loan. Neither the copy nor Anna has just one such date, but every loan does.
?? What happens if you put a returned copy on the shelf and then call Cara?
Somebody else can take it in the meantime, and Cara comes for nothing. So it goes directly from LENT to KEPT for Cara.
?? Why is the date handed in and not read with LocalDate.now()?
The demo and the tests want to jump to a day after the due date. With a date from outside this is one line.
?? When does it make sense to turn the member from a name into a class?
When it gets data and rules of its own, for example open fines or a number of loans that depends on the kind of card.
