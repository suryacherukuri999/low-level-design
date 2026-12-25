title: Association: they know each other
sum: The plain line between two classes: who knows whom, how many, in which direction, and what to do when both sides must agree.
words: association relationship knows a has reference multiplicity one to one one to many many to many bidirectional unidirectional navigability association class link class line
code: club club club
---
An **association** is the simplest connection: an object of one class **knows** an object of another class for longer than a moment. It does not own it. In code it is just a field.

> ex: Your dentist|You know your dentist, the number is in your phone. The dentist knows you too, your name is in their list. Nobody owns anybody. If you move to another city, you both go on living.

## The problem: names instead of connections
A hiking club writes its tours down. A tour has a guide. The first version stores only the name of the guide.

::stack Two ways to say who leads the tour
cols: The tour stores | What you can do with it
{hot} The text "Cara" | Print it. To find the phone number you must search all guides. There may be two Caras, or none
{good} The guide object itself | Ask it anything, at once: `tour.guide().phone()`
::

An association is this second way: the tour holds a **reference** to the guide, as explained in [Classes and objects](classes-objects.html).

::uml A tour knows its guide
Tour:hl@0,0 | - name: String | - guide: Guide | + guide(): Guide
Guide@1,0 | - name: String | - phone: String
Tour --> Guide: led by
::

::uml The same as real objects: two tours, one guide
object lake: Tour@0,0 | name = "Lake walk"
object peak: Tour@0,1 | name = "High peak"
object cara: Guide@1,0.5 | name = "Cara" | phone = "555 20 81"
lake: Tour --> cara: Guide
peak: Tour --> cara: Guide
::

If the lake walk is cancelled, Cara is still there. **Independent lives** is the sign of a plain association.

## How many? The little numbers
At each end of the line you can write how many objects are possible there. This is called **multiplicity**.

::stack The numbers and how to read them
cols: Sign | Means | Example
{plain} `1` | Exactly one | A tour has exactly one guide
{plain} `0..1` | None or one | A tour has a dog, or not
{plain} `*` | Any number, also none | A guide leads many tours, or none yet
{plain} `1..*` | At least one | A tour has at least one hiker
{plain} `2..8` | From 2 to 8 | A mountain rope holds 2 to 8 people
::

::uml Read it from both sides
Guide@0,0
Tour@1.5,0
Hiker@3,0
Guide 1 --> * Tour: leads
Tour * --> 1..* Hiker: takes
::

Read it like this: *one guide leads many tours. Each tour takes at least one hiker, and one hiker can join many tours.* The number stands at the **far** end: "how many of those over there for one of me?".

::stack Three famous shapes, and how they look in code
cols: Shape | Example | In code
{good} One to one | A hiker and their emergency card | One field on one side
{tcp} One to many | A guide and their tours | A field in `Tour`, or a list in `Guide`, or both
{eth} Many to many | Hikers and tours | A list, or better a class of its own in the middle
::

## Who knows whom? The direction
An open arrow head shows the direction. `Tour → Guide` means: the tour can ask the guide, but the guide does not know the tours. Without an arrow head both know each other, or it is not yet decided.

Start with **one** direction. Ask which question is needed: "Who leads this tour?" needs the arrow from tour to guide. Add the other one only when you really need "Which tours does Cara lead?".

If both sides know each other, they must always say the same. The danger: one side is changed, the other one forgotten.

::flow Half a connection is worse than none
Lake walk^guide = Dev:s@0,0 | Cara's list^Lake walk, High peak:bad@1,0
Dev's list^empty:bad@1,1
Lake walk^guide = Dev ~> Cara's list^Lake walk, High peak: is still in there
Lake walk^guide = Dev => Dev's list^empty: is missing
::

The cure: **one method changes both sides**, and nobody else may.

```java
import java.util.*;

class Guide {
    private final String name;
    private final Set<Tour> tours = new LinkedHashSet<>();
    Guide(String name) { this.name = name; }

    String name() { return name; }
    Set<Tour> tours() { return Set.copyOf(tours); }
    void link(Tour t) { tours.add(t); }          // called only by Tour
    void unlink(Tour t) { tours.remove(t); }     // called only by Tour
}

class Tour {
    private final String name;
    private Guide guide;

    Tour(String name, Guide guide) {
        this.name = name;
        changeGuide(guide);
    }

    final void changeGuide(Guide next) {
        if (guide != null) guide.unlink(this);
        guide = next;
        next.link(this);
    }

    String name() { return name; }
    Guide guide() { return guide; }
}
```
```python
from __future__ import annotations

class Guide:
    def __init__(self, name: str) -> None:
        self.name = name
        self._tours: set[Tour] = set()

    def tours(self) -> frozenset[Tour]:
        return frozenset(self._tours)

    def link(self, t: Tour) -> None:             # called only by Tour
        self._tours.add(t)

    def unlink(self, t: Tour) -> None:           # called only by Tour
        self._tours.discard(t)

class Tour:
    def __init__(self, name: str, guide: Guide) -> None:
        self.name = name
        self.guide = guide
        guide.link(self)

    def change_guide(self, next_: Guide) -> None:
        self.guide.unlink(self)
        self.guide = next_
        next_.link(self)
```

```java
Guide cara = new Guide("Cara"), dev = new Guide("Dev");
Tour lake = new Tour("Lake walk", cara);
Tour peak = new Tour("High peak", cara);
lake.changeGuide(dev);
System.out.println(lake.guide().name() + " leads the lake walk");
System.out.println("Cara " + cara.tours().size() + ", Dev " + dev.tours().size());
```
```python
cara, dev = Guide("Cara"), Guide("Dev")
lake = Tour("Lake walk", cara)
peak = Tour("High peak", cara)
lake.change_guide(dev)
print(f"{lake.guide.name} leads the lake walk")
print(f"Cara {len(cara.tours())}, Dev {len(dev.tours())}")
```
```text
Dev leads the lake walk
Cara 1, Dev 1
```

::useq changeGuide keeps both sides together
You:actor | lake: Tour | cara: Guide | dev: Guide
0>1: changeGuide(dev)
1>2: unlink(lake)
2-->1: done
1>1: guide = dev
1>3: link(lake)
3-->1: done
1-->0: done
::

## When the connection itself has data
Hikers and tours: many to many. Now the club wants to know when somebody signed up and whether they have paid. Where does "paid" belong? Not to the hiker, who joins many tours. Not to the tour, which has many hikers. It belongs to the **connection**. So the connection becomes a class of its own.

::uml The line has turned into a class
Hiker@0,0 | - name: String
SignUp:new@1,0 | - day: Date | - paid: boolean | + pay()
Tour@2,0 | - name: String
SignUp * --> 1 Hiker: who
SignUp * --> 1 Tour: for
::

```java
import java.time.LocalDate;

class SignUp {
    private final String hiker;
    private final Tour tour;
    private final LocalDate day;
    private boolean paid = false;

    SignUp(String hiker, Tour tour, LocalDate day) {
        this.hiker = hiker;
        this.tour = tour;
        this.day = day;
    }

    void pay() { paid = true; }
    String line() {
        return hiker + ", " + tour.name() + ", " + day + (paid ? ", paid" : ", open");
    }
}

SignUp eve = new SignUp("Eve", lake, LocalDate.of(2026, 5, 2));
eve.pay();
System.out.println(eve.line());
```
```python
from datetime import date

class SignUp:
    def __init__(self, hiker: str, tour: Tour, day: date) -> None:
        self._hiker = hiker
        self._tour = tour
        self._day = day
        self._paid = False

    def pay(self) -> None:
        self._paid = True

    def line(self) -> str:
        state = "paid" if self._paid else "open"
        return f"{self._hiker}, {self._tour.name}, {self._day}, {state}"

eve = SignUp("Eve", lake, date(2026, 5, 2))
eve.pay()
print(eve.line())
```
```text
Eve, Lake walk, 2026-05-02, paid
```

This trick is very common in interviews: *booking* between guest and room, *loan* between member and book, *match* between two players.

> tip: Hidden class between two others|Whenever two things are connected "many to many", ask: "Does the connection have a date, a price or a status?" If yes, give it a name and make it a class.

## The official words
| They say | It means |
| **Unidirectional, bidirectional** | One side knows the other, or both know each other |
| **Navigability** | The open arrow: it shows who can ask whom |
| **Cardinality** | Another word for multiplicity: how many on each side |
| **Association class** | A connection with its own data, such as `SignUp` |

!! An association is a field that points to another object. Both live their own lives.
!! I start with one direction and add the way back only when a question needs it.
!! If the connection itself has data, like a date or a status, it becomes a class of its own.

?? How does an association look in code?
As a field that holds a reference to another object, or a list of such references.
?? What does `1..*` at the end of a line mean?
At least one object of that side for each object of the other side.
?? Why should you avoid two directions if you can?
Both sides must always agree. Every change has to touch two places, and one is easily forgotten.
?? Hikers join many tours, tours have many hikers. Where does "has paid" belong?
Into a class between them, for example `SignUp`. It connects one hiker with one tour and holds the data of this connection.
?? The tour is deleted. What happens to its guide?
Nothing. In an association both objects live independently of each other.
