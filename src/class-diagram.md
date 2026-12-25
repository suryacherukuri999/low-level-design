title: Class diagrams: from words to a drawing
sum: You can read them already. Now you draw one yourself, in five steps, and turn it into code line by line.
words: uml class diagram draw how to step by step from requirements to diagram multiplicity stereotype mermaid plantuml mistakes level of detail whiteboard
code: camp camp
---
In [Reading a class diagram](reading-class-diagrams.html) you learned the signs. Reading is half of it. In an interview you must **draw** one in about ten minutes, while you talk. This lesson shows a way that always works: from few things to many, never everything at once.

> ex: Drawing a face|Nobody starts with the eyelashes. You draw the oval, then two lines for the eyes, then the nose. If the oval is wrong, you erase one line and not one hour. Class diagrams are drawn in the same way: names, then lines, then details.

## The task
*A campsite has pitches. A pitch is a place for one tent. Some pitches have electricity and cost more. A guest books a pitch for some nights. In summer the price is higher.*

## Step 1: collect the nouns
Write down the nouns, then ask for each: does it have its own data or its own rules?

::stack Which nouns become classes?
cols: Noun | Decision | Why
{good} campsite | Class | Holds all pitches and makes bookings
{good} pitch | Class | Has a number and maybe electricity
{good} guest | Class | Has a name and a phone number
{good} booking | Class | Connects a guest, a pitch and nights
{warm} night, price | Field | Only a number or a date
{plain} tent | Left out | Nobody asks anything about it
::

Draw only the names. Nothing else yet.

::uml After one minute: four boxes
Campsite@0,0 | Pitch@1,0
Guest@0,1 | Booking@1,1
::

## Step 2: connect them and say it aloud
Draw a line only if you can read it as a sentence. Add the small numbers directly.

::uml After three minutes: lines and numbers
Campsite@0,0 | Pitch@1.5,0
Guest@0,1 | Booking@1.5,1
Campsite 1 *-- 1..* Pitch: has
Campsite 1 *-- 0..* Booking: keeps
Booking 0..* --> 1 Pitch: for
Booking 0..* --> 1 Guest: by
::

- A campsite **has** one or more pitches. Without the campsite there are no pitches, so the diamond is filled.
- A booking is **for** exactly one pitch. One pitch has many bookings over the year.
- A booking is **by** exactly one guest. The guest lives on when the booking ends, so no diamond.

If you are not sure about a line, look at [Which line should I draw?](which-line.html)

## Step 3: only the fields that matter
::uml After five minutes: what everybody knows
Campsite@0,0 | - pitches: List | - bookings: List
Pitch@1.7,0 | + number: int | + power: boolean
Guest@0,1 | + name: String | + phone: String
Booking@1.7,1 | + from: LocalDate | + nights: int
Campsite 1 *-- 1..* Pitch
Campsite 1 *-- 0..* Booking
Booking 0..* --> 1 Pitch
Booking 0..* --> 1 Guest
::

Do **not** write `- pitch: Pitch` into `Booking`. The line to `Pitch` already says it. A field *and* a line for the same thing is the most common double work.

## Step 4: methods come from the sentences
Look at the verbs of the task: *books*. Then ask: who has the data for this? The campsite knows all bookings, so only the campsite can check whether a pitch is free.

## Step 5: what will change?
The price depends on the season, today. Next year it may depend on the weekend. This is the place for an interface.

::uml After eight minutes: finished
Campsite:hl@0,0 | + book(guest, from, nights, power): Booking | + total(b: Booking): int
interface PriceRule:new@1.7,0 | + cents(pitch, day): int
record Pitch@0,1 | + number: int | + power: boolean
record Booking@1,1 | + from: LocalDate | + nights: int | + overlaps(from, nights)
SummerPrice:new@2.05,1
record Guest@1,2 | + name: String | + phone: String
Campsite 1 *-- 1..* Pitch
Campsite 1 *-- 0..* Booking
Campsite --> PriceRule
SummerPrice ..|> PriceRule
Booking --> Pitch
Booking --> Guest
::

## From the drawing to code
Every sign in the diagram has one place in the code. This works in both directions.

::note Line by line
+ number: int || Java: a part of the record. Python: a field of the dataclass
Campsite *-- 1..* Pitch || A list of pitches, created inside of the campsite
Booking --> Pitch || One field with a pitch
Campsite --> PriceRule || A field that comes in through the constructor
SummerPrice ..|> PriceRule || `implements PriceRule` in Java, `(PriceRule)` in Python
+ overlaps(from, nights) || A public method. It lives where the dates are
::

```java
import java.time.*;
import java.util.*;

record Guest(String name, String phone) { }
record Pitch(int number, boolean power) { }

record Booking(Guest guest, Pitch pitch, LocalDate from, int nights) {
    boolean overlaps(LocalDate otherFrom, int otherNights) {
        return from.isBefore(otherFrom.plusDays(otherNights))
            && otherFrom.isBefore(from.plusDays(nights));
    }
}

interface PriceRule { int cents(Pitch pitch, LocalDate day); }

class SummerPrice implements PriceRule {
    @Override public int cents(Pitch pitch, LocalDate day) {
        int base = pitch.power() ? 2500 : 1800;
        boolean summer = day.getMonthValue() == 7 || day.getMonthValue() == 8;
        return summer ? base + 700 : base;
    }
}

class Campsite {
    private final List<Pitch> pitches;
    private final List<Booking> bookings = new ArrayList<>();
    private final PriceRule prices;

    Campsite(List<Pitch> pitches, PriceRule prices) {
        this.pitches = List.copyOf(pitches);
        this.prices = prices;
    }

    Optional<Booking> book(Guest guest, LocalDate from, int nights, boolean power) {
        for (Pitch p : pitches) {
            boolean free = bookings.stream()
                .noneMatch(b -> b.pitch().equals(p) && b.overlaps(from, nights));
            if (free && p.power() == power) {
                Booking b = new Booking(guest, p, from, nights);
                bookings.add(b);
                return Optional.of(b);
            }
        }
        return Optional.empty();
    }

    int total(Booking b) {
        int sum = 0;
        for (int i = 0; i < b.nights(); i++) {
            sum += prices.cents(b.pitch(), b.from().plusDays(i));
        }
        return sum;
    }
}
```
```python
from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import date, timedelta

@dataclass(frozen=True)
class Guest:
    name: str
    phone: str

@dataclass(frozen=True)
class Pitch:
    number: int
    power: bool

@dataclass(frozen=True)
class Booking:
    guest: Guest
    pitch: Pitch
    start: date
    nights: int

    def overlaps(self, start: date, nights: int) -> bool:
        return (self.start < start + timedelta(days=nights)
                and start < self.start + timedelta(days=self.nights))

class PriceRule(ABC):
    @abstractmethod
    def cents(self, pitch: Pitch, day: date) -> int: ...

class SummerPrice(PriceRule):
    def cents(self, pitch: Pitch, day: date) -> int:
        base = 2500 if pitch.power else 1800
        return base + 700 if day.month in (7, 8) else base

class Campsite:
    def __init__(self, pitches: list[Pitch], prices: PriceRule) -> None:
        self._pitches = tuple(pitches)
        self._bookings: list[Booking] = []
        self._prices = prices

    def book(self, guest: Guest, start: date, nights: int, power: bool) -> Booking | None:
        for p in self._pitches:
            free = not any(b.pitch == p and b.overlaps(start, nights)
                           for b in self._bookings)
            if free and p.power == power:
                booking = Booking(guest, p, start, nights)
                self._bookings.append(booking)
                return booking
        return None

    def total(self, b: Booking) -> int:
        days = (b.start + timedelta(days=i) for i in range(b.nights))
        return sum(self._prices.cents(b.pitch, day) for day in days)
```

Two pitches, one with electricity. Anna stays from 30 June for three nights:

```java
Campsite camp = new Campsite(
    List.of(new Pitch(1, true), new Pitch(2, false)), new SummerPrice());
Booking b = camp.book(new Guest("Anna", "555-0101"),
    LocalDate.of(2027, 6, 30), 3, true).orElseThrow();
System.out.println("pitch " + b.pitch().number() + ", " + camp.total(b) + " cents");
Guest ben = new Guest("Ben", "555-0102");
var first = camp.book(ben, LocalDate.of(2027, 7, 1), 2, true);
System.out.println("Ben gets a pitch: " + first.isPresent());
var second = camp.book(ben, LocalDate.of(2027, 7, 3), 2, true);
System.out.println("Ben, two days later: " + second.isPresent());
```
```python
camp = Campsite([Pitch(1, True), Pitch(2, False)], SummerPrice())
b = camp.book(Guest("Anna", "555-0101"), date(2027, 6, 30), 3, True)
assert b is not None
print(f"pitch {b.pitch.number}, {camp.total(b)} cents")
ben = Guest("Ben", "555-0102")
first = camp.book(ben, date(2027, 7, 1), 2, True)
print("Ben gets a pitch:", "true" if first else "false")
second = camp.book(ben, date(2027, 7, 3), 2, True)
print("Ben, two days later:", "true" if second else "false")
```
```text
pitch 1, 8900 cents
Ben gets a pitch: false
Ben, two days later: true
```

One night in June (2,500) and two in July (3,200 each) make 8,900.

## How much detail?
::stack Three levels of the same diagram
cols: Level | What you draw | When
{good} Sketch | Names and lines | First three minutes, talking about ideas
{eth} Interview | Plus the important fields and methods | The picture you leave on the board
{plain} Complete | Every type, every private method | Almost never. The code says it better
::

## Mistakes that everybody makes at first
::tables Check your drawing with this list
[mistakes] What you see, What is wrong, Better
Triangle at the child, The arrow points the wrong way, The triangle touches the parent
Getters and setters, Nobody needs to read that, Leave them out
Ten lines into one box, One class does everything, Split it
No small numbers, One or many? Unclear, Write 1 or 0..*
Lines without a sentence, The line has no meaning, Read it aloud or delete it
Crossing lines, Hard to read, Parents above and owners left
::

> tip: On a computer|Many interviews use a shared text editor. Then you can "draw" with text. The two tools Mermaid and PlantUML turn such lines into a picture:

```mermaid
classDiagram
  Campsite "1" *-- "1..*" Pitch : has
  Campsite "1" *-- "0..*" Booking : keeps
  Booking "0..*" --> "1" Pitch : for
  SummerPrice ..|> PriceRule
```

Without any tool, a list is enough: "Campsite has many Pitch, has many Booking. Booking points to one Pitch and one Guest."

## The official words
| They say | It means |
| **Multiplicity** | The small numbers at the ends of a line, such as 1 or 0..* |
| **Stereotype** | The small word above a name, such as «interface» |
| **Domain model** | The first sketch: only the things of the story and their lines |
| **Attribute, operation** | UML's names for a field and a method |
| **Noun analysis** | Finding classes by collecting the nouns of the task |

!! Names first, then lines with numbers, then fields and methods. Never all at once.
!! I draw a line only if I can read it aloud as a sentence.
!! I leave out getters, private helpers and everything that the lines already say.

?? What do you draw in the first minute?
Only boxes with names, the important nouns of the task.
?? Why should `Booking` not have the text `- pitch: Pitch` when there is a line to `Pitch`?
The line already says it. Writing it twice costs time and can become wrong.
?? Where do the methods come from?
From the verbs of the task. Each one goes to the class that has the data for it.
?? Which side does the triangle of inheritance touch?
The parent or the interface.
?? How much detail does an interview diagram need?
Names, lines with numbers, the important fields and the public methods. No getters.
