title: Dependency: it uses it for a moment
sum: The dashed arrow: one class needs another one to do its work. How to see hidden dependencies, and how to make them harmless.
words: dependency uses-a dashed arrow coupling parameter local variable static call hidden dependency clock now testable client supplier change ripple
code: desk desk desk
---
A class **depends** on another one when it cannot do its work without it: it calls it, creates it or gets it as an input. If it also keeps the other object in a field, we draw the stronger line of an [association](association.html). If it only uses it for a moment, we draw a **dashed arrow**.

> ex: Asking the way|You ask a stranger where the station is. For one minute you need this person. Then you go on, and you do not even know their name.

## Four ways to depend on something
The ticket desk of a museum prints tickets.

::uml The desk needs four others, but keeps only one
TicketDesk:hl@1,0 | - prices: PriceList | + sell(visitor, printer): Ticket
PriceList@2.3,0
Visitor@0,1 | Printer@1,1 | Ticket@2,1
TicketDesk --> PriceList: keeps in a field
TicketDesk ..> Visitor: input
TicketDesk ..> Printer: input
TicketDesk ..> Ticket: creates, gives back
::

::stack Where a dependency hides in the code
cols: Way | Looks like
{plain} As an input | `sell(Visitor v, Printer p)`
{plain} As the answer | `Ticket sell(...)`
{plain} Made inside | `var t = new Ticket(...)`
{plain} Called directly | `LocalTime.now()`, `Math.max(...)`
::

```java
import java.time.LocalTime;

record Visitor(String name, int age) {}
record Ticket(String text) {}

interface Printer { void print(String line); }

class PriceList {
    int cents(Visitor v) { return v.age() < 18 ? 0 : 1200; }
}

class TicketDesk {
    private final PriceList prices;
    TicketDesk(PriceList prices) { this.prices = prices; }

    Ticket sell(Visitor v, Printer printer) {
        Ticket t = new Ticket(v.name() + ": " + prices.cents(v) + " cents");
        printer.print(t.text());
        return t;
    }
}

TicketDesk desk = new TicketDesk(new PriceList());
desk.sell(new Visitor("Eve", 15), line -> System.out.println(line));
```
```python
from dataclasses import dataclass
from datetime import time
from typing import Callable

@dataclass(frozen=True)
class Visitor:
    name: str
    age: int

@dataclass(frozen=True)
class Ticket:
    text: str

Printer = Callable[[str], None]          # any function that takes a line of text

class PriceList:
    def cents(self, v: Visitor) -> int:
        return 0 if v.age < 18 else 1200

class TicketDesk:
    def __init__(self, prices: PriceList) -> None:
        self._prices = prices

    def sell(self, v: Visitor, printer: Printer) -> Ticket:
        t = Ticket(f"{v.name}: {self._prices.cents(v)} cents")
        printer(t.text)
        return t

desk = TicketDesk(PriceList())
desk.sell(Visitor("Eve", 15), print)
```
```text
Eve: 0 cents
```

::lanes How long does the desk know the others?
x: morning, visitor 1, visitor 2, evening
lane PriceList :: 0-3 in a field, all day:cool
lane Printer :: 1-1.5 used:hot; 2-2.5 used:hot
lane Visitor :: 1-1.5 Eve:ok; 2-2.5 Ben:ok
::

## Why anybody cares: changes travel backwards
An arrow means "needs". So a change travels **against** the arrow: if the printer suddenly wants two inputs instead of one, the ticket desk must be changed as well. The printer itself does not care about the desk.

::flow The arrow says "needs". The trouble comes back along the same line
TicketDesk:s@0,0 | Printer:hl@2,0
Must be changed too:bad@0,1 | print(line) becomes^print(line, copies):w@2,1
TicketDesk ~> Printer: needs
print(line) becomes^print(line, copies) => Must be changed too: the change travels back
::

Every arrow is a possible reason for a change. So: **few arrows, and arrows to things that rarely change.** An [interface](interfaces.html) with one method changes less often than a class with thirty.

## The hidden dependency: time
The museum closes at 18:00. This method looks innocent:

```java
class DoorSign {
    boolean open() {
        int hour = LocalTime.now().getHour();     // hidden: the clock of the computer
        return hour >= 9 && hour < 18;
    }
}
```
```python
from datetime import datetime

class DoorSign:
    def open(self) -> bool:
        hour = datetime.now().hour                # hidden: the clock of the computer
        return 9 <= hour < 18
```

How do you test it? At 17:59 the test is green, at 18:01 it is red. Nobody sees from outside that this class needs a clock. It is a **hidden dependency**. Others of this kind: random numbers, the network, files, and global objects like a [Singleton](singleton.html).

The cure is always the same: **ask for it openly.** Put it into the inputs.

```java
class HonestSign {
    boolean open(LocalTime now) {
        return !now.isBefore(LocalTime.of(9, 0)) && now.isBefore(LocalTime.of(18, 0));
    }
}

HonestSign sign = new HonestSign();
System.out.println("17:59 " + (sign.open(LocalTime.of(17, 59)) ? "open" : "closed"));
System.out.println("18:00 " + (sign.open(LocalTime.of(18, 0)) ? "open" : "closed"));
```
```python
class HonestSign:
    def open(self, now: time) -> bool:
        return time(9, 0) <= now < time(18, 0)

sign = HonestSign()
print("17:59 " + ("open" if sign.open(time(17, 59)) else "closed"))
print("18:00 " + ("open" if sign.open(time(18, 0)) else "closed"))
```
```text
17:59 open
18:00 closed
```

::uml Hidden and honest
DoorSign:bad@0,0 | + open(): boolean
SystemClock@0,1 | + now(): Time $
HonestSign:ok@1.4,0 | + open(now): boolean
Time@1.4,1
! DoorSign ..> SystemClock: secretly
HonestSign ..> Time: you can see it
::

Now you can test any time of the day in a thousandth of a second.

## Circles
A needs B, and B needs A. Now you can neither understand nor test nor reuse one without the other. Break the circle: move the shared part into a third class, or let one side know only an interface.

::uml A circle, and the way out
Order:bad@0,0 | Invoice:bad@0,1
Order#2@2,0 | Invoice#2@1.4,1 | Money:new@2.6,1
! Order ..> Invoice
! Invoice ..> Order
Order#2 ..> Money
Order#2 ..> Invoice#2
Invoice#2 ..> Money
::

## How to keep dependencies harmless
1. **Ask for less.** If a method needs only the age, give it the age and not the whole visitor.
2. **Depend on a promise** (interface) if there are several ways to do it, or if it is outside your program.
3. **Get it from outside**, do not build it inside. That is [dependency injection](dependency-injection.html).
4. **Let all arrows point one way:** from the details (screen, printer) to the core (rules, prices), never back. More in [Depend on promises](dip.html).

::flow Details point to the core, the core points to nobody
Screen:s@0,0 | Printer:s@0,1 | Database:s@0,2
Rules and prices:ok@1.4,1
Screen > Rules and prices: needs
Printer > Rules and prices: needs
Database > Rules and prices: needs
::

> tip: Read your imports|The import lines at the top of a file are the list of its dependencies. If there are twenty, the class does too much.

## The official words
| They say | It means |
| **Coupling** | How strongly classes hang on each other. Many arrows, high coupling |
| **Client, supplier** | The class that needs, and the class that is needed |
| **Ripple effect** | One change forces changes in all classes that depend on it |
| **Parameter** | An input of a method, such as the printer |
| **Circular dependency** | The circle: two classes that need each other |

!! A dependency is any class I need to do my work. If I keep it in a field, I draw an association, otherwise a dashed arrow.
!! Changes travel against the arrow. So I let arrows point to things that rarely change.
!! Time, random numbers and the network are hidden dependencies. I pass them in, so I can test the code.

?? What does the dashed arrow in a class diagram mean?
"Needs for a moment": the class at the start uses the class at the arrow head, but does not keep it.
?? Name three places in the code where a dependency can appear.
As an input of a method, as its return type, as an object made inside the method, or as a direct call of a class method.
?? If the printer changes, who has to change with it?
Everybody whose arrow points to the printer. Changes travel against the direction of the arrow.
?? Why is `LocalTime.now()` inside a rule a problem?
The result depends on the clock of the computer. You cannot test it at any time you like. Pass the time in.
?? What is bad about a circle of dependencies?
Neither class can be understood, tested or used without the other. Move the shared part out, or put an interface between them.
