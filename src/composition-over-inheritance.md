title: Building from parts instead of inheriting
sum: Why ten small helpers beat a big family tree, shown with robot vacuum cleaners, and when inheritance is still right.
words: composition over inheritance composing objects delegation favor composition class explosion combination mixin strategy has-a is-a reuse runtime swap
code: tree parts parts
---
You want to use code again. There are two ways: **inherit** it from a parent, or **hold** a helper object and let it work for you. The advice "favour composition over inheritance" (from the famous pattern book of 1994) says: try the second way first.

> ex: Building blocks and statues|A statue is carved from one stone. If you want another arm, you need a new statue. A figure from building blocks gets another arm in two seconds: click, off, click, on. Inheritance carves, composition clicks.

## The problem: the family tree explodes
A company sells robot cleaners. Some vacuum, some mop. So far so good:

::uml Two children, everything is fine
abstract Robot@0.5,0 | + clean() *
VacuumRobot@0,1 | MopRobot@1,1
VacuumRobot --|> Robot
MopRobot --|> Robot
::

Then somebody wants to choose how the robot finds its way: random, or with a map. And how it reports: with a beep, or with a message to the phone. Each choice doubles the number of classes.

::tree Every choice doubles the family
Robot*
  Vacuum
    Random
      Beep~
      Phone~
    Map
      Beep~
      Phone~
  Mop
    Random
      Beep~
      Phone~
    Map
      Beep~
      Phone~
::

```java
class RandomVacuum {
    void clean() { System.out.println("random way, vacuum"); }
}
class MapVacuum extends RandomVacuum {
    @Override void clean() { System.out.println("by map, vacuum"); }
}
class MapVacuumWithPhone extends MapVacuum {
    @Override void clean() { super.clean(); System.out.println("message to the phone"); }
}
class MapMopWithPhone {              // a copy of the phone part: no common parent fits
    void clean() {
        System.out.println("by map, mop");
        System.out.println("message to the phone");
    }
}

new MapVacuumWithPhone().clean();
```
```python
class RandomVacuum:
    def clean(self) -> None:
        print("random way, vacuum")

class MapVacuum(RandomVacuum):
    def clean(self) -> None:
        print("by map, vacuum")

class MapVacuumWithPhone(MapVacuum):
    def clean(self) -> None:
        super().clean()
        print("message to the phone")

class MapMopWithPhone:               # a copy of the phone part: no common parent fits
    def clean(self) -> None:
        print("by map, mop")
        print("message to the phone")

MapVacuumWithPhone().clean()
```
```text
by map, vacuum
message to the phone
```

::plot Three choices with n kinds each
x: kinds per choice
y: classes to write
xt: 1=1, 2=2, 3=3, 4=4
yt: 0=0, 16=16, 32=32, 48=48, 64=64
line inheritance [hot]: 1 1, 2 8, 3 27, 4 64
line parts [good]: 1 3, 2 6, 3 9, 4 12
::

With three choices of four kinds each you need 4 × 4 × 4 = 64 classes, or 4 + 4 + 4 = 12 parts.

## The better way: one robot, exchangeable parts
Find what **varies**, and turn each of it into a part with an interface.

::uml One Robot class. The differences live in its parts
Robot:hl@0,2.5 | - way: Navigator | - tool: Tool | - reporter: Reporter | + clean() | + change(tool)
interface Navigator@1,0.5 | + next(): String | interface Tool@1,2.5 | + work(place) | interface Reporter@1,4.5 | + done()
RandomWay@2,0 | MapWay@2,1 | Vacuum@2,2 | Mop@2,3 | Beep@2,4 | Phone@2,5
Robot o--> Navigator
Robot o--> Tool
Robot o--> Reporter
RandomWay ..|> Navigator
MapWay ..|> Navigator
Vacuum ..|> Tool
Mop ..|> Tool
Beep ..|> Reporter
Phone ..|> Reporter
::

```java
interface Navigator { String next(); }
interface Tool { void work(String place); }
interface Reporter { void done(); }

class MapWay implements Navigator {
    private final String[] rooms = {"kitchen", "hall"};
    private int i = 0;
    @Override public String next() { return rooms[i++ % rooms.length]; }
}
class Vacuum implements Tool {
    @Override public void work(String place) { System.out.println("vacuum the " + place); }
}
class Mop implements Tool {
    @Override public void work(String place) { System.out.println("mop the " + place); }
}
class Phone implements Reporter {
    @Override public void done() { System.out.println("message to the phone"); }
}

class Robot {
    private final Navigator way;
    private final Reporter reporter;
    private Tool tool;

    Robot(Navigator way, Tool tool, Reporter reporter) {
        this.way = way;
        this.tool = tool;
        this.reporter = reporter;
    }

    void change(Tool next) { tool = next; }

    void clean() {
        tool.work(way.next());        // the robot does not work, it lets its parts work
        reporter.done();
    }
}
```
```python
from abc import ABC, abstractmethod
from itertools import cycle

class Navigator(ABC):
    @abstractmethod
    def next(self) -> str: ...

class Tool(ABC):
    @abstractmethod
    def work(self, place: str) -> None: ...

class Reporter(ABC):
    @abstractmethod
    def done(self) -> None: ...

class MapWay(Navigator):
    def __init__(self) -> None:
        self._rooms = cycle(["kitchen", "hall"])

    def next(self) -> str:
        return next(self._rooms)

class Vacuum(Tool):
    def work(self, place: str) -> None:
        print(f"vacuum the {place}")

class Mop(Tool):
    def work(self, place: str) -> None:
        print(f"mop the {place}")

class Phone(Reporter):
    def done(self) -> None:
        print("message to the phone")

class Robot:
    def __init__(self, way: Navigator, tool: Tool, reporter: Reporter) -> None:
        self._way = way
        self._tool = tool
        self._reporter = reporter

    def change(self, next_: Tool) -> None:
        self._tool = next_

    def clean(self) -> None:
        self._tool.work(self._way.next())  # the robot does not work, its parts do
        self._reporter.done()
```

That the robot passes the work on to its parts is called **delegation**.

## Parts can be changed while the program runs
A robot that was born as a `VacuumRobot` stays one forever. A robot with a *tool* can get another tool at noon:

```java
Robot robby = new Robot(new MapWay(), new Vacuum(), new Phone());
robby.clean();
robby.change(new Mop());
robby.clean();
```
```python
robby = Robot(MapWay(), Vacuum(), Phone())
robby.clean()
robby.change(Mop())
robby.clean()
```
```text
vacuum the kitchen
message to the phone
mop the hall
message to the phone
```

::useq The same robot, two tools
You:actor | robby: Robot | v: Vacuum | m: Mop
0>1: clean()
1>2: work("kitchen")
2-->1: done
1-->0: done
0>1: change(m)
1-->0: done
0>1: clean()
1>3: work("hall")
3-->1: done
1-->0: done
::

## Both ways side by side
::stack Inherit or hold?
cols: | Inherit | Hold a part
{plain} Sentence | "is a kind of" | "has a", "uses a"
{plain} Fixed when | the class is written | the object is made, or even later
{plain} Knows about the other | much: the inside of the parent | little: only the interface
{plain} Several choices | every combination is a class | combine freely
{plain} Test | always together with the parent | with a fake part
{plain} Price | none at the start | a few more small classes, one more jump when reading
::

## When inheritance is still right
Do not throw it away. It is fine when **all** of this is true:

1. The sentence "X is a Y" is really true, today and next year.
2. X can do everything that Y can do (see [Children keep the promise](lsp.html)).
3. There is only **one** direction of difference, and the tree stays flat.

Example: error types. `NotEnoughCredit` *is an* `Exception`. One parent, one level, nothing to combine.

::activity Inherit or hold?
s:start@0,0
Is "X is a Y" always true?:d@1,0
Is there only one kind of difference?:d@1,1
Hold a part:ok@2,0.5
Inherit, one level@1,2
s > Is "X is a Y" always true?
Is "X is a Y" always true? > Is there only one kind of difference?: yes
Is "X is a Y" always true? > Hold a part: no
Is there only one kind of difference? > Hold a part: no
Is there only one kind of difference? > Inherit, one level: yes
::

> note: One word, two meanings|In a class diagram, *composition* is the filled diamond: the whole owns its parts. Here the word only means "build from parts". The parts of our robot come from outside, so in the picture they have an empty diamond. Both are right.

> tip: You already know the patterns|A part that can be exchanged is the [Strategy](strategy.html) pattern. A part wrapped around another part is a [Decorator](decorator.html). Parts that vary in two directions are a [Bridge](bridge.html).

## The official words
| They say | It means |
| **Class explosion** | Every combination needs a class of its own |
| **Code reuse** | Using the same code in several places |
| **Fragile base class** | A change in the parent breaks its children |
| **Mixin** | A small Python class that adds one ability to others |
| **Runtime, compile time** | While the program runs, and before, when the code is checked |

!! I look for what varies, turn it into a small interface, and let the class hold an object of it.
!! Inheritance multiplies the classes for every combination. Parts only add up.
!! I inherit only when "is a" is always true and there is just one kind of difference.

?? What does "favour composition over inheritance" mean?
To use code again, first try to hold a helper object, and inherit only if it really is the same kind of thing.
?? Why does the number of classes explode with inheritance?
Every combination of choices needs a class of its own. With three choices of four kinds that is 64.
?? What is delegation?
An object gets a call and lets one of its parts do the work.
?? What can a part do that a parent class cannot?
It can be exchanged while the program runs, and replaced by a fake in a test.
?? Give an example where inheritance is fine.
Your own error types: they are errors, the tree is flat, and nothing has to be combined.
