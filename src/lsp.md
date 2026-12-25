title: L: a child must keep the promises of its parent
sum: When "is a" is a trap, how a child class breaks its parent's contract, and three ways to repair it.
words: lsp liskov substitution principle barbara liskov contract rectangle square precondition postcondition subtype unsupported operation inheritance solid l
code: bad good good rect
---
Barbara Liskov, a computer scientist, described this idea in 1987. In simple words: **wherever your program expects a parent, you must be able to hand it any child, and nothing may break.** The compiler checks only the names of the methods. Whether the child *behaves* like the parent, only you can check.

> ex: A substitute teacher|The timetable says "maths, 10 o'clock". The regular teacher is ill, somebody else comes. If this person teaches maths, everything goes on. If they say "I only teach on sunny days", the timetable is broken, although a person called "teacher" stood in the room.

## The problem: a child that says no
An office has printers. A small receipt printer is also a printer, so somebody writes `extends Printer`.

::uml It looks right in the diagram
Printer@0,0 | + print(text) | + printBothSides(text)
ReceiptPrinter:bad@0,1 | + print(text) | ! + printBothSides(text)
Report@1.3,0 | + run(p: Printer)
ReceiptPrinter --|> Printer
Report ..> Printer: uses
note N1@1.3,1 | The child throws an error here.
N1 .. ReceiptPrinter
::

```java
class Printer {
    void print(String text) { System.out.println("[page] " + text); }
    void printBothSides(String text) { System.out.println("[2 sides] " + text); }
}

class ReceiptPrinter extends Printer {
    @Override void print(String text) { System.out.println("[receipt] " + text); }
    @Override void printBothSides(String text) {
        throw new UnsupportedOperationException("receipts have one side");
    }
}

class Report {
    void run(Printer p) { p.printBothSides("sales in March"); }
}

new Report().run(new Printer());
try {
    new Report().run(new ReceiptPrinter());
} catch (UnsupportedOperationException e) {
    System.out.println("crash: " + e.getMessage());
}
```
```python
class Printer:
    def print(self, text: str) -> None:
        print(f"[page] {text}")

    def print_both_sides(self, text: str) -> None:
        print(f"[2 sides] {text}")

class ReceiptPrinter(Printer):
    def print(self, text: str) -> None:
        print(f"[receipt] {text}")

    def print_both_sides(self, text: str) -> None:
        raise NotImplementedError("receipts have one side")

class Report:
    def run(self, p: Printer) -> None:
        p.print_both_sides("sales in March")

Report().run(Printer())
try:
    Report().run(ReceiptPrinter())
except NotImplementedError as e:
    print(f"crash: {e}")
```
```text
[2 sides] sales in March
crash: receipts have one side
```

`Report` did nothing wrong. It got "a Printer" and called a method of `Printer`. The lie is in the word `extends`.

## What a parent really promises
A method is a small **contract** (an agreement with two sides). The child signs it too.

::stack The contract of a method
cols: Part | Rule for the child | Broken when...
{eth} What I accept | The same or **more** | The parent takes any amount, the child only up to 20 euros
{good} What I give back | The same or **better** | The parent never returns null, the child sometimes does
{warm} Which errors | No **new surprises** | The child throws "not supported"
{tcp} What stays true | All facts of the parent | The balance is never below zero, the child allows it
::

A simple picture for the first two lines: a child may be *more generous*, never *more strict*.

::flow More generous is fine, more strict is not
zone Parent@0,0,1,0
zone Good child@0,1,1,1
zone Bad child@0,2,1,2
accepts 1 to 100:s@0,0 | returns a list:s@1,0
accepts 1 to 500:ok@0,1 | returns a sorted list:ok@1,1
accepts 1 to 20:x@0,2 | sometimes null:x@1,2
accepts 1 to 100 > returns a list
accepts 1 to 500 > returns a sorted list
accepts 1 to 20 > sometimes null
::

## Repair 1: split the promise
Not every printer can print on both sides. So this ability becomes a promise of its own.

::uml Now nobody signs more than they can do
interface Printer@0.6,0 | + print(text)
interface TwoSided:new@1.9,0 | + printBothSides(text)
ReceiptPrinter:ok@0,1 | OfficePrinter@1.3,1
Report@2.6,1 | + run(p: TwoSided)
ReceiptPrinter ..|> Printer
OfficePrinter ..|> Printer
OfficePrinter ..|> TwoSided
Report ..> TwoSided: needs
::

```java
interface Printer { void print(String text); }
interface TwoSided { void printBothSides(String text); }

class ReceiptPrinter implements Printer {
    @Override public void print(String text) { System.out.println("[receipt] " + text); }
}

class OfficePrinter implements Printer, TwoSided {
    @Override public void print(String text) { System.out.println("[page] " + text); }
    @Override public void printBothSides(String text) {
        System.out.println("[2 sides] " + text);
    }
}

class Report {
    void run(TwoSided p) { p.printBothSides("sales in March"); }
}
```
```python
from abc import ABC, abstractmethod

class Printer(ABC):
    @abstractmethod
    def print(self, text: str) -> None: ...

class TwoSided(ABC):
    @abstractmethod
    def print_both_sides(self, text: str) -> None: ...

class ReceiptPrinter(Printer):
    def print(self, text: str) -> None:
        print(f"[receipt] {text}")

class OfficePrinter(Printer, TwoSided):
    def print(self, text: str) -> None:
        print(f"[page] {text}")

    def print_both_sides(self, text: str) -> None:
        print(f"[2 sides] {text}")

class Report:
    def run(self, p: TwoSided) -> None:
        p.print_both_sides("sales in March")
```

```java
new Report().run(new OfficePrinter());
// new Report().run(new ReceiptPrinter());   the compiler says no
Printer[] printers = {new OfficePrinter(), new ReceiptPrinter()};
for (Printer p : printers) p.print("hello");
```
```python
Report().run(OfficePrinter())
# Report().run(ReceiptPrinter())   the type checker says no
printers: list[Printer] = [OfficePrinter(), ReceiptPrinter()]
for p in printers:
    p.print("hello")
```
```text
[2 sides] sales in March
[page] hello
[receipt] hello
```

The error moved from the evening, when the report runs, to the moment when you compile. That is the best place for an error.

## The famous example: rectangle and square
In school, a square **is a** rectangle. In code, this child breaks its parent.

```java
class Rectangle {
    protected int width, height;
    void setWidth(int w) { width = w; }
    void setHeight(int h) { height = h; }
    int area() { return width * height; }
}

class Square extends Rectangle {
    @Override void setWidth(int w) { width = w; height = w; }
    @Override void setHeight(int h) { width = h; height = h; }
}

for (Rectangle r : new Rectangle[] {new Rectangle(), new Square()}) {
    r.setWidth(5);
    r.setHeight(4);
    System.out.println(r.getClass().getSimpleName() + ": " + r.area());
}
```
```python
class Rectangle:
    def __init__(self) -> None:
        self.width = self.height = 0

    def set_width(self, w: int) -> None:
        self.width = w

    def set_height(self, h: int) -> None:
        self.height = h

    def area(self) -> int:
        return self.width * self.height

class Square(Rectangle):
    def set_width(self, w: int) -> None:
        self.width = self.height = w

    def set_height(self, h: int) -> None:
        self.width = self.height = h

for r in (Rectangle(), Square()):
    r.set_width(5)
    r.set_height(4)
    print(f"{type(r).__name__}: {r.area()}")
```
```text
Rectangle: 20
Square: 16
```

::cells The caller expects 5 × 4 = 20
row Step: start, setWidth(5), setHeight(4), area
row Rectangle: 0 × 0, 5 × 0, 5 × 4:ok, 20:ok
row Square: 0 × 0, 5 × 5, 4 × 4:hot, 16:hot
note: the second call silently changed the width
::

The parent promised: "the height changes, the width stays". The square cannot keep that. **"Is a" in real life is not enough. "Behaves like" is the question.**

Repair 2: no setters. If both are fixed when they are created (`record Rectangle(int w, int h)`), nothing can break any more. Repair 3: no parent and child at all, but a common interface `Shape` with `area()`.

::uml Repair 3: brothers and sisters, not parent and child
interface Shape@0.5,0 | + area(): int
record Rectangle:ok@0,1 | + width: int | + height: int
record Square:ok@1,1 | + side: int
Rectangle ..|> Shape
Square ..|> Shape
::

## Signs that L is broken
::note Red flags in code
throw new UnsupportedOperationException() || The child signed too much
void printBothSides(String t) { } || An empty method: the caller believes that something happened
if (p instanceof ReceiptPrinter) || The caller must know the child. The promise is not enough
// do not use with a ReceiptPrinter || A comment repairs what the design broke
::

> tip: The short test|Take every test that you have for the parent and run it with the child. If one fails, the child is not a real child.

## The official words
| They say | It means |
| **LSP (Liskov substitution principle)** | Every child works wherever the parent is expected |
| **Subtype** | A type that can stand in for another one |
| **Precondition** | What must be true before the call. A child may not ask for more |
| **Postcondition** | What is promised after the call. A child may not promise less |
| **Invariant** | What is always true. The child must keep it too |

!! Every child must work everywhere the parent works, without surprises.
!! A child may accept more and promise more, never less.
!! If a child must say "not supported", I split the promise or I use composition.

?? What does the Liskov rule say in one sentence?
Where a parent is expected, every child must work without breaking the program.
?? Why can the compiler not find such errors?
It checks only names and types of methods, not their behaviour.
?? Why is a square with setters a bad child of a rectangle?
Setting the height also changes the width. The rectangle promised that the width stays.
?? The parent accepts amounts up to 100, the child only up to 20. Is that allowed?
No. The child is stricter than the parent, so a legal call can fail.
?? Name one way to repair a child that throws "not supported".
Split the ability into its own interface, so that only the classes that can do it sign it.
