title: Design a meeting room planner
sum: Is the room free from 11 to 12? Only two neighbours in a sorted calendar decide. Then the best room, one step to take it, and the fewest rooms a firm needs.
words: meeting room scheduler calendar booking conflict overlap interval treemap floor ceiling bisect capacity best fit strategy observer notify recurring meetings minimum rooms sweep line low level design
code: rooms rooms rooms
---
A firm has a few rooms and many meetings. Somebody says: "Six people, from 11 to 12." The program finds a room that is big enough and free, writes the meeting down and tells all six. This is a favourite question, because behind it stands one small and important skill: to see if two **times overlap**.

> ex: The paper calendar on the door|Beside the door hangs a page with one line for each meeting, in the order of the day. You want 11 to 12. You put your finger at 11 and look at the line just **above** and the line just **below**. If the one above is over by 11 and the one below starts at 12 or later, you write your line. The rest of the page does not matter.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} May two meetings touch, 10 to 11 and 11 to 12? | "Yes." | the end does not belong to the meeting
{good} Who chooses the room? | "The program. The smallest one that fits." | a rule as an object
{good} What can people do? | "Book, cancel, ask which rooms are free." | three methods
{tcp} Who is told? | "All people of the meeting." | listeners
{warm} Meetings that repeat every week? | "Later." | say how it would fit in
::

## Name: when do two times overlap?
::lanes The old meeting is from 10 to 12
x: 8:00, 9:00, 10:00, 11:00, 12:00, 13:00
lane old :: 2-4 old meeting
lane 9 to 11 :: 1-3 overlap:hot
lane 10:30 to 11:30 :: 2.5-3.5 overlap:hot
lane 8 to 10 :: 0-2 fits:ok
lane 12 to 13 :: 4-5 fits:ok
::

Do not write four cases with many `if`. One line is enough. Two times overlap if **each one starts before the other one ends**: `a.start < b.end` and `b.start < a.end`. With `<` and not `<=`, two meetings may touch.

A room could hold a list, and you compare the new time with every meeting: 1,000 meetings, 1,000 comparisons, O(n). If the meetings are **sorted by start**, only the one before and the one after can be in the way. Finding this place in a sorted structure takes about 10 steps, O(log n).

::cells Only the two neighbours count: 11:00 to 12:00?
row Elm: 9:00 to 10:00, 10:00 to 11:00:ok, here?:new, 13:00 to 14:00:ok, 15:00 to 16:00
note: The one before ends at 11:00, the one after starts at 13:00. So it fits.
::

## Draw
::uml The classes
Planner:hl@0,0 | - rooms: List of Room | - best: rule that sorts rooms | + book(subject, people, slot): Meeting | + cancel(meeting) | + freeRooms(slot, people): List
Room:ok@1.6,0 | + name, seats | - day: meetings by start | + isFree(slot): boolean | + tryBook(meeting): boolean | + remove(meeting): boolean
record Meeting:new@1.6,1.7 | + id, subject | + people | + slot, room
record Slot@0.2,1.7 | + start, end: minutes | + overlaps(other): boolean
Planner *--> 1..* Room
Room --> 0..* Meeting: holds
Meeting *--> 1 Slot
::

The rule for the best room is a [Strategy](strategy.html). In Java the ready interface `Comparator` does the job, in Python a key function.

## Write: a room and its day
```java
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.BiConsumer;

record Slot(int start, int end) {                           // minutes of the day
    Slot { if (start >= end) throw new IllegalArgumentException("the end is too early"); }

    static Slot of(int hour, int minute, int length) {
        return new Slot(hour * 60 + minute, hour * 60 + minute + length);
    }
    boolean overlaps(Slot other) { return start < other.end && other.start < end; }
}
record Meeting(int id, String subject, List<String> people, Slot slot, Room room) { }

class Room {
    final String name;
    final int seats;
    private final TreeMap<Integer, Meeting> day = new TreeMap<>();      // sorted by start

    Room(String name, int seats) { this.name = name; this.seats = seats; }

    synchronized boolean isFree(Slot slot) {
        var before = day.floorEntry(slot.start());          // starts then or earlier
        var after = day.higherEntry(slot.start());          // starts later
        return (before == null || !before.getValue().slot().overlaps(slot))
            && (after == null || !after.getValue().slot().overlaps(slot));
    }
    synchronized boolean tryBook(Meeting m) {               // look and take in one step
        if (!isFree(m.slot())) return false;
        day.put(m.slot().start(), m);
        return true;
    }
    synchronized boolean remove(Meeting m) { return day.remove(m.slot().start(), m); }
}
```
```python
from bisect import bisect_right, insort
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from itertools import count
from threading import RLock

@dataclass(frozen=True)
class Slot:
    start: int                      # minutes of the day
    end: int

    def __post_init__(self) -> None:
        if self.start >= self.end:
            raise ValueError("the end is too early")

    @staticmethod
    def of(hour: int, minute: int, length: int) -> "Slot":
        return Slot(hour * 60 + minute, hour * 60 + minute + length)

    def overlaps(self, other: "Slot") -> bool:
        return self.start < other.end and other.start < self.end

@dataclass(frozen=True)
class Meeting:
    id: int
    subject: str
    people: tuple[str, ...]
    slot: Slot
    room: "Room"

def start_of(m: Meeting) -> int:
    return m.slot.start

class Room:
    def __init__(self, name: str, seats: int) -> None:
        self.name = name
        self.seats = seats
        self._day: list[Meeting] = []               # sorted by start
        self._lock = RLock()

    def is_free(self, slot: Slot) -> bool:
        with self._lock:
            i = bisect_right(self._day, slot.start, key=start_of)
            neighbours = self._day[max(0, i - 1):i + 1]     # one before, one after
            return not any(m.slot.overlaps(slot) for m in neighbours)

    def try_book(self, m: Meeting) -> bool:         # look and take in one step
        with self._lock:
            if not self.is_free(m.slot):
                return False
            insort(self._day, m, key=start_of)
            return True

    def remove(self, m: Meeting) -> bool:
        with self._lock:
            if m not in self._day:
                return False
            self._day.remove(m)
            return True
```

`TreeMap` keeps its keys sorted. `floorEntry` finds the neighbour before, `higherEntry` the one after. Python has no such map, but `bisect` finds the place in a sorted list by halving.

## Write: the planner
```java
class Planner {
    private final List<Room> rooms;
    private final Comparator<Room> best;
    private final AtomicInteger lastId = new AtomicInteger();
    private final List<BiConsumer<String, Meeting>> listeners =
        new CopyOnWriteArrayList<>();

    Planner(List<Room> rooms, Comparator<Room> best) {
        this.rooms = List.copyOf(rooms); this.best = best;
    }
    void onChange(BiConsumer<String, Meeting> listener) { listeners.add(listener); }

    List<Room> freeRooms(Slot slot, int people) {
        return rooms.stream().filter(r -> r.seats >= people && r.isFree(slot))
            .sorted(best).toList();
    }
    Meeting book(String subject, List<String> people, Slot slot) {
        for (Room room : freeRooms(slot, people.size())) {  // the best one first
            Meeting m = new Meeting(lastId.incrementAndGet(), subject, people, slot, room);
            if (room.tryBook(m)) { tell("booked", m); return m; }
        }
        throw new IllegalStateException("no room for " + subject);
    }
    void cancel(Meeting m) { if (m.room().remove(m)) tell("cancelled", m); }

    private void tell(String what, Meeting m) { listeners.forEach(l -> l.accept(what, m)); }
}
```
```python
class Planner:
    def __init__(self, rooms: list[Room], best: Callable[[Room], int]) -> None:
        self._rooms = list(rooms)
        self._best = best
        self._listeners: list[Callable[[str, Meeting], None]] = []
        self._ids = count(1)

    def on_change(self, listener: Callable[[str, Meeting], None]) -> None:
        self._listeners.append(listener)

    def free_rooms(self, slot: Slot, people: int) -> list[Room]:
        free = [r for r in self._rooms if r.seats >= people and r.is_free(slot)]
        return sorted(free, key=self._best)

    def book(self, subject: str, people: list[str], slot: Slot) -> Meeting:
        for room in self.free_rooms(slot, len(people)):     # the best one first
            m = Meeting(next(self._ids), subject, tuple(people), slot, room)
            if room.try_book(m):
                self._tell("booked", m)
                return m
        raise ValueError(f"no room for {subject}")

    def cancel(self, m: Meeting) -> None:
        if m.room.remove(m):
            self._tell("cancelled", m)

    def _tell(self, what: str, m: Meeting) -> None:
        for listener in self._listeners:
            listener(what, m)
```

```java
List<Room> rooms = List.of(new Room("Oak", 12), new Room("Elm", 4), new Room("Fir", 6));
Comparator<Room> smallest = Comparator.comparingInt(r -> r.seats);
Planner planner = new Planner(rooms, smallest);
planner.onChange((what, m) -> System.out.println(
    m.subject() + " " + what + ", " + m.room().name + ", mail to " + m.people().size()));

planner.book("Plan", List.of("Anna", "Ben", "Cara"), Slot.of(9, 0, 60));
Meeting talk = planner.book("Talk", List.of("Dev", "Eve"), Slot.of(9, 30, 60));
planner.book("Review", List.of("Anna", "Dev"), Slot.of(10, 0, 60));
Slot morning = Slot.of(9, 0, 120);
for (Room r : planner.freeRooms(morning, 3)) System.out.println("free: " + r.name);
planner.cancel(talk);
for (Room r : planner.freeRooms(morning, 3)) System.out.println("free: " + r.name);

Planner quiet = new Planner(rooms, smallest);
List<Future<Meeting>> tries = new ArrayList<>();
try (ExecutorService pool = Executors.newFixedThreadPool(8)) {
    for (int i = 0; i < 20; i++)
        tries.add(pool.submit(
            () -> quiet.book("Team", List.of("Ben"), Slot.of(14, 0, 60))));
}
long got = tries.stream().filter(f -> f.state() == Future.State.SUCCESS).count();
System.out.println(got + " of 20 teams found a room");
```
```python
rooms = [Room("Oak", 12), Room("Elm", 4), Room("Fir", 6)]

def smallest(r: Room) -> int:
    return r.seats

planner = Planner(rooms, smallest)
planner.on_change(lambda what, m: print(
    f"{m.subject} {what}, {m.room.name}, mail to {len(m.people)}"))

planner.book("Plan", ["Anna", "Ben", "Cara"], Slot.of(9, 0, 60))
talk = planner.book("Talk", ["Dev", "Eve"], Slot.of(9, 30, 60))
planner.book("Review", ["Anna", "Dev"], Slot.of(10, 0, 60))
morning = Slot.of(9, 0, 120)
for r in planner.free_rooms(morning, 3):
    print("free:", r.name)
planner.cancel(talk)
for r in planner.free_rooms(morning, 3):
    print("free:", r.name)

quiet = Planner(rooms, smallest)
with ThreadPoolExecutor(8) as pool:
    tries = [pool.submit(quiet.book, "Team", ["Ben"], Slot.of(14, 0, 60))
             for _ in range(20)]
print(sum(t.exception() is None for t in tries), "of 20 teams found a room")
```
```text
Plan booked, Elm, mail to 3
Talk booked, Fir, mail to 2
Review booked, Elm, mail to 2
free: Oak
Talk cancelled, Fir, mail to 2
free: Fir
free: Oak
3 of 20 teams found a room
```

## Change: a room that is gone in the last moment
`freeRooms` gives a list. A moment later it may be old, because somebody else was faster. So `book` does not trust the list. It asks the room to `tryBook`, and the room looks **again** and writes in one step, under its own lock.

::useq Elm was free a moment ago
Ben:actor | planner: Planner | elm: Room | fir: Room
0>1: book(Team, 14:00 to 15:00)
1>2: isFree(slot)
2-->1: yes
2: Cara books it now
1>2: tryBook(meeting)
2-->1: no
1>3: tryBook(meeting)
3-->1: yes
1-->0: Team is in Fir
::

Each room has its own lock, and nobody ever holds two. So there is no [deadlock](locks.html), and people who book different rooms do not wait for each other.

## Change: how many rooms does the firm need?
This is often asked as a small task of its own. Write each start as +1 and each end as -1, sort them by time, and add up. The highest number is the answer. If a start and an end have the same time, the **end comes first**, because meetings may touch.

::cells Four meetings as a list of events
row time: 9:00, 9:30, 10:00, 10:00, 10:00, 10:30, 11:00, 12:00
row event: +1:ok, +1:ok, -1:dim, +1:ok, +1:ok, -1:dim, -1:dim, -1:dim
row rooms: 1, 2, 1, 2, 3:hot, 2, 1, 0
note: The meetings: 9 to 10, 9:30 to 10:30, 10 to 11, 10 to 12. At 10:00 the end comes first.
::

::plot The same four meetings: rooms in use
x: time of day
y: rooms
xt: 0=9:00, 0.5=9:30, 1=10:00, 1.5=10:30, 2=11:00, 3=12:00
yt: 0, 1, 2, 3
line rooms [hot]: 0 1, 0.5 1, 0.5 2, 1 2, 1 3, 1.5 3, 1.5 2, 2 2, 2 1, 3 1, 3 0
mark 1.25 3 a: three rooms are needed
::

Sorting costs O(n log n), the walk only O(n). The official name for this walk over sorted events is **sweep line**.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Every Monday for ten weeks | ten slots with one series number. Check all ten, then write all ten
{good} The room must have a screen | a condition on the room, before the rule that sorts
{good} Is the meeting booked, running or over? | work it out from the clock. Only "cancelled" must be written down
{tcp} "Find a time when all six people are free" | each person has a calendar like a room. Ask all calendars for the same slot
{warm} 15 minutes for cleaning after each meeting | make the end 15 minutes later when you look for overlaps
::

## How to say it
> "Each room has its meetings sorted by start. Two times overlap if each starts before the other ends, so I only check the neighbour before and the one after. That is O(log n). The planner sorts the rooms with a rule, here the smallest that fits, and tries one after the other. `tryBook` checks and writes under the lock of the room, because the list of free rooms can be old a moment later. All people are told after the lock is free."

## The official words
| They say | It means |
| **Interval** | A time with a start and an end, here `Slot` |
| **Conflict** | Two meetings want the same room at the same time |
| **Binary search** | Finding the place in a sorted list by halving |
| **Recurring meeting** | A meeting that repeats, for example every Monday |
| **Balanced search tree** | What works inside `TreeMap`: always sorted, always quick |
| **Min-heap** | The other usual way to count rooms: it holds the end times |

!! Two times overlap if each one starts before the other one ends.
!! Keep the meetings sorted by start. Then only two neighbours matter.
!! A list of free rooms is old at once. The room itself checks again when it is taken.

?? 10 to 11 and 11 to 12: do they overlap?
No. The end does not belong to the meeting. The test uses "smaller than", not "smaller or equal", so they may touch.
?? Why look at only two meetings of the day?
The day is sorted and has no overlaps. If the one before ends in time and the one after starts late enough, all others are even further away.
?? Why does `book` not simply take the first room from `freeRooms`?
Between looking and taking, somebody else can book it. `tryBook` looks again and takes in one step.
?? How do you find the fewest rooms for a list of meetings?
Sort starts (+1) and ends (-1) by time, ends first at the same time, and add up. The highest sum is the number of rooms.
?? Why does the rule return an order and not one room?
The best room may be gone. Then the planner simply tries the next one.
