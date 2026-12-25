title: Iterator: one after the other, without looking inside
sum: What hides behind every for loop, how to give your own class one, and why some of them never end.
words: iterator pattern iterable hasNext next for each generator yield traverse collection lazy infinite concurrent modification snapshot
code: plan lazy fail
---
You use this pattern every day: `for (Song s : playlist)` in Java, `for song in playlist` in Python. An **iterator** is a small object that knows *where we are* and gives the **next** element. The one who walks does not need to know whether there is a list, a tree or a file behind it.

> ex: The reading finger|A child reads a book with a finger under the line. The finger knows the place, the book does not. Two children can read the same book with two fingers, at different places. The finger is the iterator, the book is the collection.

## The problem: everybody knows your inside
A company has a calendar and wants to go through **working days**: no Saturdays, no Sundays, no holidays. Without an iterator, everybody who needs them writes the same loop.

::flow Three programs repeat the same skipping
Delivery plan:s@0,0 | Holiday list:s@0,1 | Salary run:s@0,2
skip weekends, skip holidays:x@1.8,0 | skip weekends, skip holidays#2:x@1.8,1 | skip weekends (holidays forgotten):hl@1.8,2
Delivery plan > skip weekends, skip holidays
Holiday list > skip weekends, skip holidays#2
Salary run > skip weekends (holidays forgotten)
::

## Two small roles
::uml The collection makes a new finger for everybody who asks
interface Iterable@0,0 | + iterator(): Iterator
interface Iterator@2,0 | + hasNext(): boolean | + next()
WorkingDays:hl@0,1 | - from: LocalDate | - to: LocalDate | - free: Set | + iterator()
DayIterator:new@2,1 | - day: LocalDate | + hasNext(): boolean | + next(): LocalDate
WorkingDays ..|> Iterable
DayIterator ..|> Iterator
WorkingDays ..> DayIterator: makes a new one
::

- **Iterable**: "you can walk through me". It has one method that makes an iterator.
- **Iterator**: the finger. "Is there another one?" and "give me the next one".

```java
import java.time.*;
import java.util.*;

class WorkingDays implements Iterable<LocalDate> {
    private final LocalDate from, to;                     // to is included
    private final Set<LocalDate> free;
    WorkingDays(LocalDate from, LocalDate to, Set<LocalDate> free) {
        this.from = from; this.to = to; this.free = free;
    }

    @Override public Iterator<LocalDate> iterator() {
        return new Iterator<>() {
            private LocalDate day = skip(from);           // the finger

            @Override public boolean hasNext() { return !day.isAfter(to); }

            @Override public LocalDate next() {
                if (!hasNext()) throw new NoSuchElementException();
                LocalDate result = day;
                day = skip(day.plusDays(1));
                return result;
            }
        };
    }

    private LocalDate skip(LocalDate d) {
        while (d.getDayOfWeek().getValue() > 5 || free.contains(d)) d = d.plusDays(1);
        return d;
    }
}

LocalDate monday = LocalDate.of(2027, 5, 3);
var days = new WorkingDays(monday, monday.plusDays(8), Set.of(LocalDate.of(2027, 5, 6)));
for (LocalDate d : days) System.out.print(d.getDayOfMonth() + " ");
System.out.println();
int count = 0;
for (LocalDate d : days) count++;                 // a second walk starts from the front
System.out.println(count + " working days");
```
```python
from collections.abc import Iterator
from datetime import date, timedelta

class WorkingDays:
    def __init__(self, start: date, end: date, free: set[date]) -> None:
        self._start = start
        self._end = end  # included
        self._free = free

    def __iter__(self) -> Iterator[date]:
        day = self._start  # the finger
        while day <= self._end:
            if day.isoweekday() <= 5 and day not in self._free:
                yield day  # give one, then sleep until the next question
            day += timedelta(days=1)

monday = date(2027, 5, 3)
days = WorkingDays(monday, monday + timedelta(days=8), {date(2027, 5, 6)})
print("".join(f"{d.day} " for d in days))
count = sum(1 for _ in days)  # a second walk starts from the front
print(f"{count} working days")
```
```text
3 4 5 7 10 11 
6 working days
```

::cells May 2027: the finger jumps over the grey days
row Day: Mo 3:ok, Tu 4:ok, We 5:ok, Th 6:dim, Fr 7:ok, Sa 8:dim, Su 9:dim, Mo 10:ok, Tu 11:ok
note: Thursday the 6th is a holiday in this example
::

The rule "what is a working day" now stands in one place, and every loop in the program can use it. Because `iterator()` makes a **new** finger each time, two loops can run at the same time without disturbing each other.

::cells Two loops, two fingers, one collection
row Days: 3, 4, 5, 7, 10, 11
ptr 1: finger of the delivery plan
ptr 4: finger of the salary run
::

## What the for loop really does
::useq for (LocalDate d : days), slowly
loop: for loop | days: WorkingDays | it: DayIterator
0>1: iterator()
new 1>2: create
1-->0: it
loop [until hasNext() says no]
0>2: hasNext()
2-->0: true
0>2: next()
2-->0: May 3, May 4 ...
end
::

In Python, the word `yield` builds the iterator for you. The function gives one value, **stops in the middle**, and goes on at the same place when the next value is asked for. Such a function is called a *generator*.

## Lazy: only what is needed, even without an end
An iterator calculates one element when somebody asks. So it can walk through something that never ends, such as "every third day from now on".

```java
import java.util.*;
import java.util.stream.*;

class EveryNth implements Iterable<Integer> {
    private final int step;
    EveryNth(int step) { this.step = step; }
    @Override public Iterator<Integer> iterator() {
        return new Iterator<>() {
            private int day = 0;
            @Override public boolean hasNext() { return true; }      // never ends
            @Override public Integer next() { return day += step; }
        };
    }
}

for (int day : new EveryNth(3)) {
    if (day > 10) break;                                  // you decide when it is enough
    System.out.print(day + " ");
}
System.out.println();
System.out.println(Stream.iterate(3, d -> d + 3).limit(3).toList());
```
```python
from collections.abc import Iterator
from itertools import count, islice

def every_nth(step: int) -> Iterator[int]:
    day = 0
    while True:  # never ends
        day += step
        yield day

for day in every_nth(3):
    if day > 10:
        break  # you decide when it is enough
    print(day, end=" ")
print()
print(list(islice(count(3, 3), 3)))
```
```text
3 6 9 
[3, 6, 9]
```

::bars Elements in memory while you read 1 million lines
All lines in a list first | 1,000,000 | 1000000 | hot
An iterator, line by line | 1 | 1 | good
::

## The trap: changing while walking
What happens if somebody removes an element while the finger is on its way?

```java
import java.util.*;

List<String> guests = new ArrayList<>(List.of("Anna", "Ben", "Cara", "Dev"));
try {
    for (String g : guests) if (g.equals("Ben")) guests.remove(g);
} catch (ConcurrentModificationException e) {
    System.out.println("stopped: it changed under the finger");
}
guests = new ArrayList<>(List.of("Anna", "Ben", "Cara", "Dev"));
guests.removeIf(g -> g.equals("Ben"));                    // the right way
System.out.println(guests);
```
```python
guests = {"Anna": 1, "Ben": 2, "Cara": 3, "Dev": 4}
try:
    for g in guests:
        if g == "Ben":
            del guests[g]
except RuntimeError:
    print("stopped: it changed under the finger")
names = [g for g in ["Anna", "Ben", "Cara", "Dev"] if g != "Ben"]  # the right way
print("[" + ", ".join(names) + "]")
```
```text
stopped: it changed under the finger
[Anna, Cara, Dev]
```

- Java notices it for its normal lists and stops with an error (*fail-fast*).
- Python stops for dictionaries and sets. For lists it does **not** stop: it silently skips an element. That is worse.
- The safe way: walk through a **copy**, or let the collection do the work (`removeIf`, a new list).

::cells Why a list in Python skips one: remove "Ben" while the finger is at 1
row Before: Anna, Ben:hot, Cara, Dev
row After: Anna, Cara:warm, Dev
ptr 1: finger goes on to 2, Cara was never seen
::

## In an interview
You will not write an iterator often. But it is a nice extra in three places: walking over the free seats of a hall, over the feed of a social network page by page, over all files in a folder tree. Say: "I make it iterable, then the caller does not see my inner list."

> tip: Never return your inner list|`return pitches;` gives everybody the right to change it. Return a copy, a read-only view or an iterator. See [Encapsulation](encapsulation.html).

## The official words
| They say | It means |
| **Traversal** | Walking through all elements, one after the other |
| **Cursor** | The place where the walk is now: the finger |
| **Lazy evaluation** | A value is calculated only when somebody asks for it |
| **Snapshot** | A copy of the list, so that later changes do not disturb the walk |
| **Infinite sequence** | A row without an end, such as "every third day" |

!! An iterator knows the place and gives the next element. The collection stays closed.
!! Every loop gets its own iterator, so several can walk at the same time.
!! Iterators are lazy: one element at a time, even if there is no end.

?? What are the two methods of an iterator in Java?
`hasNext()` asks whether there is another element, `next()` gives it.
?? Why does the collection make a new iterator for each loop?
Each walk needs its own place. Two loops can then run at the same time.
?? What does `yield` do in Python?
It gives one value and stops there. At the next question the function goes on at the same place.
?? How can an iterator walk through something without an end?
It calculates one element only when it is asked. The caller stops when it is enough.
?? What happens in Java when you remove an element inside a for-each loop?
It stops with a ConcurrentModificationException. Use `removeIf` or walk through a copy.
